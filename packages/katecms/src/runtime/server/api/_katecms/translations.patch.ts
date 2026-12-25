import { defineEventHandler, readBody } from 'h3'
import { useRuntimeConfig } from '#imports'
import { isMultilingualLocales, setStringTranslation } from '@katecms/core'
import { getDb } from '../../utils/db'
import { requireUser } from '../../utils/session'
import { requirePermission } from '../../utils/permissions'
import { fail } from '../../utils/collections'
import { getLocalesConfig } from '../../utils/locale'

interface TranslationItem {
  domain?: unknown
  locale?: unknown
  msgid?: unknown
  msgstr?: unknown
}

/** Save translations. An empty string removes the saved translation. */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const roles = useRuntimeConfig().katecms?.roles ?? {}
  requirePermission(user, 'options', 'update', roles)

  const body = await readBody(event) as { locale?: unknown, items?: unknown }
  const fallbackLocale = typeof body?.locale === 'string' ? body.locale.trim().toLowerCase() : ''
  const locales = getLocalesConfig()
  if (!isMultilingualLocales(locales)) {
    fail(400, 'Content languages are not enabled.')
  }
  if (!Array.isArray(body?.items)) {
    fail(400, 'Translations are required.')
  }

  const db = getDb()
  for (const item of body.items as TranslationItem[]) {
    const domain = typeof item?.domain === 'string' ? item.domain.trim() : ''
    const msgid = typeof item?.msgid === 'string' ? item.msgid : ''
    const msgstr = typeof item?.msgstr === 'string' ? item.msgstr : ''
    const locale = typeof item?.locale === 'string' && item.locale.trim()
      ? item.locale.trim().toLowerCase()
      : fallbackLocale
    if (!domain || !msgid) {
      continue
    }
    if (!locales.available.some(entry => entry.code === locale)) {
      fail(400, 'Unknown language.')
    }
    await setStringTranslation(db, { domain, locale, msgid, msgstr })
  }

  return { ok: true }
})
