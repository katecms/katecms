import type { ColumnType, Generated } from 'kysely'
import type { MediaVariantsStatus } from '../../media'

export type { MediaVariantsStatus }

/**
 * Kysely types for the CMS tables.
 *
 * Canonical DDL starts at `migrations/postgres/001_initial_schema.ts` and
 * `migrations/sqlite/001_initial_schema.ts`. While the package is beta, later
 * changes go into those files and the `.sql` copies. Keep the SQL, the `.sql`
 * copy, and this file in sync.
 *
 * Select types describe the shared JS shape: `Date`, parsed JSON, `boolean`.
 * SQLite/D1 store dates as ISO text and JSON as text; `createSqliteDb()` maps
 * those to this shape.
 */

/** timestamptz / ISO text: read as `Date`, written as `Date` or string. Insert may omit (DB default). */
type Timestamp = ColumnType<Date, Date | string | undefined, Date | string>

/** Nullable timestamp without a required insert value. */
type TimestampNullable = ColumnType<Date | null, Date | string | null | undefined, Date | string | null>

/**
 * jsonb / JSON text. `pg` parses jsonb; SQLite/D1 text is parsed by the client plugin.
 *
 * Do not wrap this in `Generated<>`: Kysely's `Selectable` only unwraps one
 * `ColumnType`, so `Generated<Json<T>>` would leave `Json<T>` on select.
 */
type Json<T = unknown> = ColumnType<T, T | undefined, T>

export type UserStatus = 'active' | 'banned'
export type CollectionStatus = 'published' | 'draft' | 'trash'

export interface UsersTable {
  id: Generated<number>
  email: string
  password_hash: string
  name: string | null
  avatar: Json | null
  role: Generated<string>
  status: Generated<UserStatus>
  /** Bumped when the password changes so older session cookies stop working. */
  session_version: Generated<number>
  /** Admin interface language. Null means the site `adminLocale`. */
  locale: string | null
  created_at: Timestamp
  updated_at: Timestamp
}

export interface CollectionsTable {
  id: Generated<number>
  type: string
  status: Generated<CollectionStatus>
  slug: string
  title: string
  locale: ColumnType<string, string | undefined, string>
  translation_group: ColumnType<string, string | undefined, string>
  fields: Json<Record<string, unknown>>
  blocks: Json<unknown[]>
  author_id: number | null
  parent_id: number | null
  menu_order: Generated<number>
  password_hash: string | null
  created_at: Timestamp
  updated_at: Timestamp
  published_at: TimestampNullable
}

export interface CollectionMetaTable {
  collection_id: number
  key: string
  value: Json | null
}

export interface CollectionRevisionsTable {
  id: Generated<number>
  collection_id: number
  author_id: number | null
  data: Json
  created_at: Timestamp
}

export interface MediaTable {
  id: Generated<number>
  filename: string
  mime_type: string
  filesize: number
  width: number | null
  height: number | null
  alt: string | null
  caption: string | null
  uploaded_by: number | null
  variants: Json<unknown[]>
  variants_status: Generated<MediaVariantsStatus>
  created_at: Timestamp
  updated_at: Timestamp
}

export interface DictionariesTable {
  id: Generated<number>
  slug: string
  title: string
  type: string
  locale: ColumnType<string, string | undefined, string>
  translation_group: ColumnType<string, string | undefined, string>
  fields: Json<Record<string, unknown>>
  parent_id: number | null
  created_at: Timestamp
  updated_at: Timestamp
}

export interface CollectionDictionariesTable {
  collection_id: number
  dictionary_id: number
}

export interface OptionsTable {
  key: string
  /** Empty when `katecms.locales` was never configured. Otherwise a content locale code. */
  locale: ColumnType<string, string | undefined, string>
  value: Json | null
}

export interface MediaTranslationsTable {
  media_id: number
  locale: string
  alt: string | null
  caption: string | null
}

export interface StringTranslationsTable {
  domain: string
  locale: string
  msgid: string
  msgstr: string
}

export interface MigrationsTable {
  id: string
  applied_at: Timestamp
}

export interface PasswordResetsTable {
  id: Generated<number>
  user_id: number
  token_hash: string
  expires_at: Timestamp
  created_at: Timestamp
}

export interface Database {
  users: UsersTable
  collections: CollectionsTable
  collection_meta: CollectionMetaTable
  collection_revisions: CollectionRevisionsTable
  media: MediaTable
  dictionaries: DictionariesTable
  collection_dictionaries: CollectionDictionariesTable
  options: OptionsTable
  media_translations: MediaTranslationsTable
  string_translations: StringTranslationsTable
  password_resets: PasswordResetsTable
  _katecms_migrations: MigrationsTable
}
