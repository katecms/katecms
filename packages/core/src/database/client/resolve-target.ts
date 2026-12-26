import type { DatabaseDriver } from '../../config'

export interface ResolveDatabaseTargetInput {
  /** `postgres`, `sqlite`, or `d1`. When omitted, a non-empty `url` selects Postgres. */
  driver?: string | null
  /** PostgreSQL connection string. */
  url?: string | null
  /** SQLite file path, `:memory:`, or `file:` URI. */
  sqliteFilename?: string | null
  /** Cloudflare D1 binding name. Used when `driver` is `d1`. Default `DB`. */
  d1Binding?: string | null
}

export type DatabaseTarget
  = | { driver: 'postgres', url: string }
    | { driver: 'sqlite', filename: string }
    | { driver: 'd1', binding: string }

function trim(value: string | null | undefined): string {
  return typeof value === 'string' ? value.trim() : ''
}

function parseDriver(value: string): DatabaseDriver | '' {
  if (value === 'postgres' || value === 'sqlite' || value === 'd1') {
    return value
  }
  if (value) {
    throw new Error(
      `[KateCMS] Unknown database driver "${value}". Use "postgres", "sqlite", or "d1".`,
    )
  }
  return ''
}

/**
 * Pick Postgres vs SQLite from adapter-supplied values.
 * Does not read env: pass `url` already resolved from config and/or environment.
 */
export function resolveDatabaseTarget(input: ResolveDatabaseTargetInput): DatabaseTarget {
  const driver = parseDriver(trim(input.driver))
  const url = trim(input.url)
  const sqliteFilename = trim(input.sqliteFilename)
  const d1Binding = trim(input.d1Binding) || 'DB'
  const resolvedDriver: DatabaseDriver = driver || (url ? 'postgres' : 'sqlite')

  if (resolvedDriver === 'postgres') {
    if (!url) {
      throw new Error(
        '[KateCMS] Postgres is selected but no connection URL was provided.',
      )
    }
    return { driver: 'postgres', url }
  }

  if (resolvedDriver === 'd1') {
    return { driver: 'd1', binding: d1Binding }
  }

  if (!sqliteFilename) {
    throw new Error(
      '[KateCMS] SQLite is selected but no filename was provided.',
    )
  }

  return { driver: 'sqlite', filename: sqliteFilename }
}
