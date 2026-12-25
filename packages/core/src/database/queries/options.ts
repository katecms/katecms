import type { Kysely, Selectable } from 'kysely'
import type { Database, OptionsTable } from '../client'

export type Option = Selectable<OptionsTable>

function normalizeKey(key: string): string {
  return key.trim()
}

/** Empty locale is the monolingual row. A configured site stores the content locale code. */
function normalizeLocale(locale?: string): string {
  return typeof locale === 'string' ? locale.trim() : ''
}

export async function listOptions(db: Kysely<Database>): Promise<Option[]> {
  return db
    .selectFrom('options')
    .selectAll()
    .orderBy('key', 'asc')
    .orderBy('locale', 'asc')
    .execute()
}

export async function listOptionsByKey(
  db: Kysely<Database>,
  key: string,
): Promise<Option[]> {
  const normalized = normalizeKey(key)
  if (!normalized) {
    return []
  }
  return db
    .selectFrom('options')
    .selectAll()
    .where('key', '=', normalized)
    .orderBy('locale', 'asc')
    .execute()
}

export async function findOption(
  db: Kysely<Database>,
  key: string,
  locale = '',
): Promise<Option | undefined> {
  const normalized = normalizeKey(key)
  if (!normalized) {
    return undefined
  }
  return db
    .selectFrom('options')
    .selectAll()
    .where('key', '=', normalized)
    .where('locale', '=', normalizeLocale(locale))
    .executeTakeFirst()
}

export async function setOption(
  db: Kysely<Database>,
  key: string,
  value: unknown | null,
  locale = '',
): Promise<Option> {
  const normalized = normalizeKey(key)
  if (!normalized) {
    throw new Error('[KateCMS] option key must be non-empty.')
  }
  const storedLocale = normalizeLocale(locale)
  return db
    .insertInto('options')
    .values({
      key: normalized,
      locale: storedLocale,
      value,
    })
    .onConflict(oc => oc
      .columns(['key', 'locale'])
      .doUpdateSet({ value }),
    )
    .returningAll()
    .executeTakeFirstOrThrow()
}

export async function deleteOption(
  db: Kysely<Database>,
  key: string,
  locale = '',
): Promise<boolean> {
  const normalized = normalizeKey(key)
  if (!normalized) {
    return false
  }
  const result = await db
    .deleteFrom('options')
    .where('key', '=', normalized)
    .where('locale', '=', normalizeLocale(locale))
    .executeTakeFirst()
  return (result.numDeletedRows ?? 0n) > 0n
}
