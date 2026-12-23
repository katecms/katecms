import { defineEventHandler, getRouterParam } from 'h3'
import { useRuntimeConfig } from '#imports'
import { findOptionTranslation, listOptionTranslations } from '@katecms/core'
import { getDb } from '../../../utils/db'
import { getCurrentUser } from '../../../utils/session'
import {
  optionFlags,
  optionPageFields,
  readOptionPageSlug,
  requireOptionPage,
  resolveOptionValues,
  toOptionMeta,
} from '../../../utils/options'
import type { OptionPageResponse } from '../../../../utils/options'
import { contentLocaleFromRequest } from '../../../utils/locale'

/**
 * Load one options page for the requested content language.
 */
export default defineEventHandler(async (event): Promise<OptionPageResponse> => {
  const slug = readOptionPageSlug(getRouterParam(event, 'page'))
  const def = requireOptionPage(slug)
  const roles = useRuntimeConfig().katecms?.roles ?? {}
  const actor = await getCurrentUser(event)
  const flags = optionFlags(actor, roles, slug)
  const locale = contentLocaleFromRequest(event)
  const db = getDb()
  const row = await findOptionTranslation(db, slug, locale)
  const translations = await listOptionTranslations(db, slug)
  const fields = optionPageFields(def.fields)

  return {
    page: toOptionMeta(slug, def),
    values: resolveOptionValues(fields, row?.fields),
    status: row?.status ?? 'draft',
    locale,
    translations: translations.map(item => ({ locale: item.locale, status: item.status })),
    canRead: flags.canRead,
    canUpdate: flags.canUpdate,
  }
})
