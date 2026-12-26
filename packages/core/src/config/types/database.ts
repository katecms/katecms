/** Database engine used by the CMS adapter. */
export type DatabaseDriver = 'postgres' | 'sqlite' | 'd1'

/**
 * User-facing database configuration.
 *
 * Core does not read env. The Nuxt/Next adapter passes `url` from config and,
 * when `driver` is `'postgres'`, may also pass `DATABASE_URL`.
 *
 * @example
 * // PostgreSQL 15+
 * { driver: 'postgres', url: 'postgres://postgres:admin@127.0.0.1:5432/katecms' }
 *
 * @example
 * // SQLite (default filename is `data/katecms.db`)
 * { sqliteFilename: 'data/katecms.db' }
 *
 * @example
 * // Cloudflare D1. The adapter reads the Worker binding named `d1Binding`.
 * { driver: 'd1', d1Binding: 'DB' }
 */
export interface DatabaseConfig {
  /**
   * Database engine. When omitted, a non-empty `url` selects Postgres,
   * otherwise SQLite. `'d1'` is never selected automatically.
   */
  driver?: DatabaseDriver
  /**
   * PostgreSQL connection string.
   * Example: `postgres://postgres:admin@127.0.0.1:5432/katecms`.
   */
  url?: string
  /**
   * SQLite file path, `:memory:`, or `file:` URI.
   * Relative paths are resolved by the adapter (Nuxt: against `rootDir`).
   * Default: `data/katecms.db`.
   */
  sqliteFilename?: string
  /**
   * Cloudflare D1 binding name on the Worker `env`.
   * Used when `driver` is `'d1'`. Default: `DB`.
   */
  d1Binding?: string
}

/** Database config after defaults and trimming. */
export interface ResolvedDatabaseConfig {
  /** Empty string means auto: Postgres if `url` is set, otherwise SQLite. */
  driver: DatabaseDriver | ''
  url: string
  sqliteFilename: string
  d1Binding: string
}
