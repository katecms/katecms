import { defineEventHandler, getQuery } from 'h3'
import { useRuntimeConfig } from '#imports'
import {
  collectTranslatableStrings,
  isAdminUiLocale,
  listStringTranslations,
  loadTranslationCatalog,
} from '@katecms/core'
import type { TranslationCatalog } from '@katecms/core'
import { getDb } from '../../utils/db'
import { requireUser } from '../../utils/session'
import { getLocalesConfig } from '../../utils/locale'

/** Source strings from config and saved translations. */
export default defineEventHandler(async (event) => {
  await requireUser(event)

  const locales = getLocalesConfig()
  const query = getQuery(event)
  const requested = typeof query.locale === 'string' ? query.locale.trim().toLowerCase() : ''
  const locale = locales.available.some(item => item.code === requested) || isAdminUiLocale(requested)
    ? requested
    : locales.default
  const config = useRuntimeConfig().katecms
  const sources = collectTranslatableStrings({
    locales: config?.locales,
    collections: config?.collections,
    dictionaries: config?.dictionaries,
    options: config?.options,
    roles: config?.roles,
  })
  const db = getDb()
  const catalogs: Record<string, TranslationCatalog> = {}
  for (const item of locales.available) {
    catalogs[item.code] = await loadTranslationCatalog(db, item.code)
  }
  const catalog = catalogs[locale] ?? await loadTranslationCatalog(db, locale)
  const saved = await listStringTranslations(db, locale)

  return {
    locale,
    sources,
    catalog,
    catalogs,
    translations: saved,
    canUpdate: true,
  }
})
