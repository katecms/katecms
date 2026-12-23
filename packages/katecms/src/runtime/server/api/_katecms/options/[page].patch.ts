import { defineEventHandler, getRouterParam, readBody } from 'h3'
import { useRuntimeConfig } from '#imports'
import { listOptionTranslations, setOptionTranslation } from '@katecms/core'
import type { CollectionStatus } from '@katecms/core'
import { getDb } from '../../../utils/db'
import { requireUser } from '../../../utils/session'
import { requirePermission } from '../../../utils/permissions'
import {
  optionFlags,
  optionPageFields,
  readFields,
  readOptionPageSlug,
  requireOptionFields,
  requireOptionPage,
  resolveOptionValues,
  toOptionMeta,
} from '../../../utils/options'
import type { OptionPageResponse } from '../../../../utils/options'
import { contentLocaleFromRequest } from '../../../utils/locale'
interface PatchBody {
  fields?: unknown
  status?: unknown
}

const STATUSES: readonly CollectionStatus[] = ['published', 'draft', 'trash']

/** Save one options page translation. */
export default defineEventHandler(async (event): Promise<OptionPageResponse> => {
  const actor = await requireUser(event)
  const slug = readOptionPageSlug(getRouterParam(event, 'page'))
  const def = requireOptionPage(slug)
  const roles = useRuntimeConfig().katecms?.roles ?? {}
  requirePermission(actor, 'options', 'update', roles, slug)

  const body = await readBody<PatchBody>(event)
  const schema = optionPageFields(def.fields)
  const fields = readFields(body?.fields)
  const status = typeof body?.status === 'string' && STATUSES.includes(body.status as CollectionStatus)
    ? body.status as CollectionStatus
    : 'published'
  if (status === 'published') {
    requireOptionFields(schema, fields)
  }

  const locale = contentLocaleFromRequest(event)
  const db = getDb()
  const row = await setOptionTranslation(db, {
    page: slug,
    locale,
    status,
    fields,
  })
  const translations = await listOptionTranslations(db, slug)
  const flags = optionFlags(actor, roles, slug)

  return {
    page: toOptionMeta(slug, def),
    values: resolveOptionValues(schema, row.fields),
    status: row.status,
    locale,
    translations: translations.map(item => ({ locale: item.locale, status: item.status })),
    canRead: flags.canRead,
    canUpdate: flags.canUpdate,
  }
})
