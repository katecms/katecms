import type { Insertable, Kysely, Selectable, Updateable } from 'kysely'
import type { CollectionStatus, Database, OptionTranslationsTable } from '../client'

export type OptionTranslation = Selectable<OptionTranslationsTable>
export type NewOptionTranslation = Insertable<OptionTranslationsTable>
export type OptionTranslationUpdate = Updateable<OptionTranslationsTable>

export async function findOptionTranslation(
  db: Kysely<Database>,
  page: string,
  locale: string,
): Promise<OptionTranslation | undefined> {
  const slug = page.trim()
  const code = locale.trim()
  if (!slug || !code) {
    return undefined
  }
  return db
    .selectFrom('option_translations')
    .selectAll()
    .where('page', '=', slug)
    .where('locale', '=', code)
    .executeTakeFirst()
}

export async function listOptionTranslations(
  db: Kysely<Database>,
  page: string,
): Promise<OptionTranslation[]> {
  const slug = page.trim()
  if (!slug) {
    return []
  }
  return db
    .selectFrom('option_translations')
    .selectAll()
    .where('page', '=', slug)
    .orderBy('locale', 'asc')
    .execute()
}

export async function setOptionTranslation(
  db: Kysely<Database>,
  values: {
    page: string
    locale: string
    status?: CollectionStatus
    fields: Record<string, unknown>
    published_at?: Date | string | null
  },
): Promise<OptionTranslation> {
  const page = values.page.trim()
  const locale = values.locale.trim()
  if (!page || !locale) {
    throw new Error('[KateCMS] option translation page and locale must be non-empty.')
  }
  const status = values.status ?? 'published'
  const publishedAt = status === 'published'
    ? (values.published_at ?? new Date())
    : (values.published_at ?? null)
  return db
    .insertInto('option_translations')
    .values({
      page,
      locale,
      status,
      fields: values.fields,
      published_at: publishedAt,
    })
    .onConflict(oc => oc
      .columns(['page', 'locale'])
      .doUpdateSet({
        status,
        fields: values.fields,
        published_at: publishedAt,
      }),
    )
    .returningAll()
    .executeTakeFirstOrThrow()
}
