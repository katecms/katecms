import { nodeRequire } from '../../client/node-require'
import { isMemorySqliteFilename, resolveSqliteFilename } from '../../client/sqlite-filename'
import {
  LEGACY_INITIAL_MIGRATION_ID,
  assertMigrationList,
  isMigrationApplied,
  rollbackTarget,
} from '../plan'
import type { SqlMigration } from '../plan'
import { migrations as coreMigrations } from './migrations'

const require = nodeRequire

interface MigrationResult {
  applied: string[]
  alreadyApplied: string[]
}

interface SqliteStatement {
  all: (...params: unknown[]) => unknown
  run: (...params: unknown[]) => unknown
}

interface SqliteDatabase {
  exec: (sql: string) => unknown
  prepare: (sql: string) => SqliteStatement
  close?: () => unknown
}

interface D1PreparedStatement {
  bind: (...values: unknown[]) => D1PreparedStatement
  all: <T = Record<string, unknown>>() => Promise<{ results: T[] }>
  run: () => Promise<unknown>
}

interface D1Database {
  prepare: (query: string) => D1PreparedStatement
  exec: (query: string) => Promise<unknown>
}

interface MigrateSqliteOptions {
  filename?: string
  database?: SqliteDatabase
  d1?: D1Database
  schemaId?: string
  schemaSql?: string
  /** Replaces the built-in core list. Used to test a step that is not shipped. */
  migrations?: SqlMigration[]
}

const LEDGER_TABLE = '_katecms_migrations'

function resolveMigrationList(override: SqlMigration[] | undefined): SqlMigration[] {
  if (!override) {
    return coreMigrations
  }
  assertMigrationList(override)
  return override
}

function reservedSchemaIds(list: readonly SqlMigration[]): Set<string> {
  return new Set([
    LEGACY_INITIAL_MIGRATION_ID,
    ...list.map(migration => migration.id),
  ])
}

type SchemaJob = { id: string, sql: string }

interface SqliteDriver {
  sessionTransaction: boolean
  exec: (sql: string) => Promise<void>
  all: <T>(sql: string, params?: unknown[]) => Promise<T[]>
  run: (sql: string, params?: unknown[]) => Promise<void>
}

function resolveOptions(input: string | MigrateSqliteOptions): MigrateSqliteOptions {
  if (typeof input === 'string') {
    return { filename: input }
  }
  return input
}

function countTargets(options: MigrateSqliteOptions): number {
  return Number(Boolean(options.filename))
    + Number(Boolean(options.database))
    + Number(Boolean(options.d1))
}

function resolveExtraSchema(options: MigrateSqliteOptions, list: readonly SqlMigration[]): SchemaJob | undefined {
  const { schemaId, schemaSql } = options
  if (schemaId == null && schemaSql == null) {
    return undefined
  }
  if (schemaId == null || schemaSql == null) {
    throw new Error(
      '[KateCMS] schemaId and schemaSql must be passed together so the add-on SQL can be recorded in `_katecms_migrations`.',
    )
  }

  const id = schemaId.trim()
  const sql = schemaSql.trim()
  if (!id || !sql) {
    throw new Error('[KateCMS] schemaId and schemaSql must be non-empty.')
  }
  if (reservedSchemaIds(list).has(id)) {
    throw new Error(
      `[KateCMS] schemaId "${id}" is reserved for a core migration. Choose another id for add-on SQL.`,
    )
  }
  return { id, sql }
}

function adaptFileDatabase(db: SqliteDatabase): SqliteDriver {
  return {
    sessionTransaction: true,
    async exec(sql: string) {
      db.exec(sql)
    },
    async all<T>(sql: string, params: unknown[] = []) {
      return db.prepare(sql).all(...params) as T[]
    },
    async run(sql: string, params: unknown[] = []) {
      db.prepare(sql).run(...params)
    },
  }
}

function adaptD1(d1: D1Database): SqliteDriver {
  return {
    sessionTransaction: false,
    async exec(sql: string) {
      await d1.exec(sql)
    },
    async all<T>(sql: string, params: unknown[] = []) {
      const stmt = params.length > 0 ? d1.prepare(sql).bind(...params) : d1.prepare(sql)
      const { results } = await stmt.all()
      return results as T[]
    },
    async run(sql: string, params: unknown[] = []) {
      const stmt = params.length > 0 ? d1.prepare(sql).bind(...params) : d1.prepare(sql)
      await stmt.run()
    },
  }
}

function isModuleNotFound(error: unknown): boolean {
  return Boolean(
    error
    && typeof error === 'object'
    && 'code' in error
    && (error.code === 'ERR_MODULE_NOT_FOUND' || error.code === 'MODULE_NOT_FOUND'),
  )
}

function isMissingNativeBindings(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error)
  return message.includes('Could not locate the bindings')
    || (message.includes('.node') && message.includes('Cannot find module'))
}

function openFailed(path: string, cause: unknown): Error {
  return new Error(
    `[KateCMS] Could not open SQLite database file "${path}".`,
    { cause },
  )
}

function fileHandle(db: SqliteDatabase): { driver: SqliteDriver, close: () => void } {
  return {
    driver: adaptFileDatabase(db),
    close: () => {
      db.close?.()
    },
  }
}

function openWithBetterSqlite(path: string): { driver: SqliteDriver, close: () => void } {
  try {
    const Database = require('better-sqlite3') as new (file: string) => SqliteDatabase
    return fileHandle(new Database(path))
  }
  catch (error) {
    if (isModuleNotFound(error) || isMissingNativeBindings(error)) {
      throw new Error(
        '[KateCMS] migrateSqlite() needs the `better-sqlite3` package to open a file database. Pass `{ d1 }` for Cloudflare D1, or `{ database }` with an open SQLite connection.',
        { cause: error },
      )
    }
    throw openFailed(path, error)
  }
}

function openFileDatabase(filename: string): { driver: SqliteDriver, close: () => void } {
  return openWithBetterSqlite(resolveSqliteFilename(filename))
}

async function applyConnectionPragmas(
  driver: SqliteDriver,
  options: { busyTimeout: boolean, wal: boolean },
): Promise<void> {
  await driver.exec('PRAGMA foreign_keys = ON')
  if (options.busyTimeout) {
    await driver.exec('PRAGMA busy_timeout = 5000')
  }
  if (options.wal) {
    await driver.exec('PRAGMA journal_mode = WAL')
  }
}

async function withDriver<T>(
  options: MigrateSqliteOptions,
  fn: (driver: SqliteDriver) => Promise<T>,
): Promise<T> {
  if (options.d1) {
    const driver = adaptD1(options.d1)
    await applyConnectionPragmas(driver, { busyTimeout: false, wal: false })
    return fn(driver)
  }
  if (options.database) {
    const driver = adaptFileDatabase(options.database)
    await applyConnectionPragmas(driver, { busyTimeout: true, wal: false })
    return fn(driver)
  }
  if (!options.filename) {
    throw new Error(
      '[KateCMS] migrateSqlite() needs exactly one target: a file path, `{ filename }`, `{ database }`, or `{ d1 }`.',
    )
  }

  const { driver, close } = openFileDatabase(options.filename)
  try {
    await applyConnectionPragmas(driver, {
      busyTimeout: true,
      wal: !isMemorySqliteFilename(options.filename),
    })
    return await fn(driver)
  }
  finally {
    close()
  }
}

async function loadAppliedIds(driver: SqliteDriver): Promise<Set<string>> {
  const tables = await driver.all<{ name: string }>(
    `SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?`,
    [LEDGER_TABLE],
  )
  if (tables.length === 0) {
    return new Set()
  }
  const ledger = await driver.all<{ id: string }>(`SELECT id FROM ${LEDGER_TABLE}`)
  return new Set(ledger.map(row => row.id))
}

async function applyOne(driver: SqliteDriver, id: string, sql: string): Promise<void> {
  if (driver.sessionTransaction) {
    await driver.exec(sql)
    await driver.run(`INSERT INTO ${LEDGER_TABLE} (id) VALUES (?)`, [id])
    return
  }

  const escapedId = id.replaceAll('\'', '\'\'')
  await driver.exec(
    `BEGIN IMMEDIATE;\n${sql}\nINSERT INTO ${LEDGER_TABLE} (id) VALUES ('${escapedId}');\nCOMMIT;`,
  )
}

async function recordApplied(driver: SqliteDriver, id: string): Promise<void> {
  if (driver.sessionTransaction) {
    await driver.run(`INSERT INTO ${LEDGER_TABLE} (id) VALUES (?)`, [id])
    return
  }

  const escapedId = id.replaceAll('\'', '\'\'')
  await driver.exec(`INSERT INTO ${LEDGER_TABLE} (id) VALUES ('${escapedId}')`)
}

async function applySchemas(
  driver: SqliteDriver,
  extra: SchemaJob | undefined,
  list: readonly SqlMigration[],
): Promise<MigrationResult> {
  await driver.exec('PRAGMA foreign_keys = ON')
  if (driver.sessionTransaction) {
    await driver.exec('BEGIN IMMEDIATE')
  }
  try {
    const jobs: SchemaJob[] = [
      ...list,
      ...extra ? [extra] : [],
    ]
    const done = await loadAppliedIds(driver)
    const applied: string[] = []
    const alreadyApplied: string[] = []

    for (const job of jobs) {
      if (done.has(job.id)) {
        alreadyApplied.push(job.id)
        continue
      }
      if (isMigrationApplied(done, job.id)) {
        await recordApplied(driver, job.id)
        alreadyApplied.push(job.id)
        done.add(job.id)
        continue
      }
      await applyOne(driver, job.id, job.sql)
      applied.push(job.id)
      done.add(job.id)
    }

    if (driver.sessionTransaction) {
      await driver.exec('COMMIT')
    }
    return { applied, alreadyApplied }
  }
  catch (error) {
    if (driver.sessionTransaction) {
      try {
        await driver.exec('ROLLBACK')
      }
      catch {
        // Keep the original failure; a failed rollback is not more useful.
      }
    }
    throw error
  }
}

function sqliteDatabaseLabel(options: MigrateSqliteOptions): string {
  if (options.d1) {
    return 'Cloudflare D1 database'
  }
  if (options.filename != null && options.filename !== '') {
    return `SQLite database «${options.filename}»`
  }
  return 'SQLite database (open connection)'
}

function logMigrationResult(result: MigrationResult, database: string): void {
  for (const id of result.applied) {
    console.log(`[KateCMS] Migration «${id}» applied to the ${database}.`)
  }
  for (const id of result.alreadyApplied) {
    console.log(`[KateCMS] Migration «${id}» has already been applied to the ${database}.`)
  }
}

export async function migrateSqlite(input: string | MigrateSqliteOptions): Promise<MigrationResult> {
  const options = resolveOptions(input)
  if (countTargets(options) !== 1) {
    throw new Error(
      '[KateCMS] migrateSqlite() needs exactly one target: a file path, `{ filename }`, `{ database }`, or `{ d1 }`.',
    )
  }

  const list = resolveMigrationList(options.migrations)
  const result = await withDriver(
    options,
    driver => applySchemas(driver, resolveExtraSchema(options, list), list),
  )
  logMigrationResult(result, sqliteDatabaseLabel(options))
  return result
}

async function undoOne(driver: SqliteDriver, id: string, down: string): Promise<void> {
  if (driver.sessionTransaction) {
    await driver.exec(down)
    await driver.run(`DELETE FROM ${LEDGER_TABLE} WHERE id = ?`, [id])
    return
  }

  const escapedId = id.replaceAll('\'', '\'\'')
  await driver.exec(
    `BEGIN IMMEDIATE;\n${down}\nDELETE FROM ${LEDGER_TABLE} WHERE id = '${escapedId}';\nCOMMIT;`,
  )
}

export async function rollbackSqlite(input: string | MigrateSqliteOptions): Promise<{ rolledBack: string }> {
  const options = resolveOptions(input)
  if (countTargets(options) !== 1) {
    throw new Error(
      '[KateCMS] rollbackSqlite() needs exactly one target: a file path, `{ filename }`, `{ database }`, or `{ d1 }`.',
    )
  }

  const list = resolveMigrationList(options.migrations)
  const database = sqliteDatabaseLabel(options)
  const rolledBack = await withDriver(options, async (driver) => {
    await driver.exec('PRAGMA foreign_keys = ON')
    if (driver.sessionTransaction) {
      await driver.exec('BEGIN IMMEDIATE')
    }
    try {
      const target = rollbackTarget(await loadAppliedIds(driver), list)
      await undoOne(driver, target.id, target.down)
      if (driver.sessionTransaction) {
        await driver.exec('COMMIT')
      }
      return target.id
    }
    catch (error) {
      if (driver.sessionTransaction) {
        try {
          await driver.exec('ROLLBACK')
        }
        catch {
          // Keep the original failure.
        }
      }
      throw error
    }
  })
  console.log(`[KateCMS] Rolled back migration «${rolledBack}» on the ${database}.`)
  return { rolledBack }
}
