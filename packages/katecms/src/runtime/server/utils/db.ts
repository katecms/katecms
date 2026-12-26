import { useRuntimeConfig } from '#imports'
import {
  createPostgresDb,
  createSqliteDb,
  resolveDatabaseTarget,
} from '@katecms/core'
import { currentD1Binding, missingD1BindingError } from './d1'

let db: ReturnType<typeof createSqliteDb> | undefined

function trimEnv(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

/** Singleton Kysely client for Nitro handlers. */
export function getDb(): ReturnType<typeof createSqliteDb> {
  if (db) {
    return db
  }

  const database = useRuntimeConfig().katecms?.database
  const driver = trimEnv(database?.driver)
  const url = trimEnv(database?.url)
    || (driver === 'postgres' ? trimEnv(process.env.DATABASE_URL) : '')

  const target = resolveDatabaseTarget({
    driver,
    url,
    sqliteFilename: database?.sqliteFilename,
    d1Binding: database?.d1Binding,
  })

  if (target.driver === 'postgres') {
    db = createPostgresDb(target.url)
    return db
  }

  if (target.driver === 'd1') {
    const d1 = currentD1Binding(target.binding)
    if (!d1) {
      throw missingD1BindingError(target.binding)
    }
    db = createSqliteDb({ d1 })
    return db
  }

  db = createSqliteDb({ filename: target.filename })
  return db
}
