export interface SqlMigration {
  id: string
  sql: string
}

/** Ledger id written before migrations were numbered. It means 001_initial_schema. */
export const LEGACY_INITIAL_MIGRATION_ID = 'katecms'

export const INITIAL_MIGRATION_ID = '001_initial_schema'

const ID_PATTERN = /^\d{3}_[a-z0-9_]+$/

export function assertMigrationList(migrations: SqlMigration[]): void {
  let previous = 0
  const seen = new Set<string>()
  for (const migration of migrations) {
    if (!ID_PATTERN.test(migration.id)) {
      throw new Error(
        `[KateCMS] Migration id "${migration.id}" must look like 001_initial_schema.`,
      )
    }
    if (seen.has(migration.id)) {
      throw new Error(`[KateCMS] Duplicate migration id "${migration.id}".`)
    }
    seen.add(migration.id)
    const version = Number(migration.id.slice(0, 3))
    if (version <= previous) {
      throw new Error(`[KateCMS] Migration "${migration.id}" is out of order.`)
    }
    previous = version
    if (!migration.sql.trim()) {
      throw new Error(`[KateCMS] Migration "${migration.id}" has empty SQL.`)
    }
  }
}

export function isMigrationApplied(applied: ReadonlySet<string>, id: string): boolean {
  if (applied.has(id)) {
    return true
  }
  return id === INITIAL_MIGRATION_ID && applied.has(LEGACY_INITIAL_MIGRATION_ID)
}
