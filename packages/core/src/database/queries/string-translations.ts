import type { Kysely } from 'kysely'
import type { Database } from '../client'
import type { TranslationCatalog } from '../../config/translate'

export async function listStringTranslations(
  db: Kysely<Database>,
  locale?: string,
): Promise<Array<{ domain: string, locale: string, msgid: string, msgstr: string }>> {
  let query = db.selectFrom('string_translations').selectAll()
  const code = locale?.trim()
  if (code) {
    query = query.where('locale', '=', code)
  }
  return query.orderBy('domain', 'asc').orderBy('msgid', 'asc').execute()
}

export async function loadTranslationCatalog(
  db: Kysely<Database>,
  locale: string,
): Promise<TranslationCatalog> {
  const rows = await listStringTranslations(db, locale)
  const catalog: TranslationCatalog = {}
  for (const row of rows) {
    const domain = catalog[row.domain] ?? {}
    domain[row.msgid] = row.msgstr
    catalog[row.domain] = domain
  }
  return catalog
}

export async function setStringTranslation(
  db: Kysely<Database>,
  input: { domain: string, locale: string, msgid: string, msgstr: string },
): Promise<void> {
  const domain = input.domain.trim()
  const locale = input.locale.trim()
  const msgid = input.msgid
  const msgstr = input.msgstr.trim()
  if (!domain || !locale || !msgid) {
    return
  }
  if (!msgstr) {
    await db
      .deleteFrom('string_translations')
      .where('domain', '=', domain)
      .where('locale', '=', locale)
      .where('msgid', '=', msgid)
      .execute()
    return
  }
  await db
    .insertInto('string_translations')
    .values({ domain, locale, msgid, msgstr })
    .onConflict(oc => oc.columns(['domain', 'locale', 'msgid']).doUpdateSet({ msgstr }))
    .execute()
}
