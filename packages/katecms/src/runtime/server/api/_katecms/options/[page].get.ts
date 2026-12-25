import { defineEventHandler, getRouterParam } from 'h3'
import { useRuntimeConfig } from '#imports'
import { getDb } from '../../../utils/db'
import { getCurrentUser } from '../../../utils/session'
import {
  findStoredOptionPage,
  listOptionPageLocales,
  optionFlags,
  optionPageFields,
  readOptionPageSlug,
  requireOptionPage,
  resolveOptionValues,
  toOptionMeta,
} from '../../../utils/options'
import type { OptionPageResponse } from '../../../../utils/options'
import { optionStorageLocaleFromRequest } from '../../../utils/locale'

/**
 * Load one options page for the requested content language.
 */
export default defineEventHandler(async (event): Promise<OptionPageResponse> => {
  const slug = readOptionPageSlug(getRouterParam(event, 'page'))
  const def = requireOptionPage(slug)
  const roles = useRuntimeConfig().katecms?.roles ?? {}
  const actor = await getCurrentUser(event)
  const flags = optionFlags(actor, roles, slug)
  const locale = optionStorageLocaleFromRequest(event)
  const db = getDb()
  const row = await findStoredOptionPage(db, slug, locale)
  const translations = await listOptionPageLocales(db, slug)
  const fields = optionPageFields(def.fields)

  return {
    page: toOptionMeta(slug, def),
    values: resolveOptionValues(fields, row?.value),
    locale,
    translations,
    canRead: flags.canRead,
    canUpdate: flags.canUpdate,
  }
})
