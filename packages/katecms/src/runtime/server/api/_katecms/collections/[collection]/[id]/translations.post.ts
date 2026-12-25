import { defineEventHandler, getRouterParam, readBody } from 'h3'
import { useRuntimeConfig } from '#imports'
import {
  createCollection,
  findCollectionById,
  findCollectionTranslation,
  isKnownLocale,
  isMultilingualLocales,
  listCollectionParentOptions,
  listCollectionTranslations,
  loadCollectionSlugPath,
} from '@katecms/core'
import { getDb } from '../../../../../utils/db'
import { requireUser } from '../../../../../utils/session'
import { requirePermission } from '../../../../../utils/permissions'
import {
  entryFlags,
  fail,
  readCollectionSlug,
  readEntryId,
  requireCollection,
  toAdminEntry,
  toCollectionMeta,
  toParentOption,
} from '../../../../../utils/collections'
import type { CollectionEntryResponse } from '../../../../../../utils/collections'
import { loadCollectionDictionaryPickers, selectedDictionaryIds } from '../../../../../utils/dictionaries'
import { frontPageFlag, loadHomepage } from '../../../../../utils/homepage'
import { getLocalesConfig } from '../../../../../utils/locale'

/** Create a draft translation of an entry in another content language. */
export default defineEventHandler(async (event): Promise<CollectionEntryResponse> => {
  const actor = await requireUser(event)
  const collectionSlug = readCollectionSlug(getRouterParam(event, 'collection'))
  const id = readEntryId(getRouterParam(event, 'id'))
  const def = requireCollection(collectionSlug)
  const roles = useRuntimeConfig().katecms?.roles ?? {}
  requirePermission(actor, 'collections', 'create', roles, collectionSlug)
  requirePermission(actor, 'collections', 'update', roles, collectionSlug)

  const locales = getLocalesConfig()
  if (!isMultilingualLocales(locales)) {
    fail(400, 'Content languages are not enabled.')
  }
  const body = await readBody<{ locale?: unknown }>(event)
  const locale = typeof body?.locale === 'string' ? body.locale.trim().toLowerCase() : ''
  if (!isKnownLocale(locales, locale)) {
    fail(422, 'Unknown language.')
  }

  const db = getDb()
  const source = await findCollectionById(db, id)
  if (!source || source.type !== collectionSlug) {
    fail(404, 'Entry not found.')
  }
  const existing = await findCollectionTranslation(db, source.translation_group, locale)
  if (existing) {
    fail(409, 'This language already has a translation.')
  }

  let parentId: number | null = null
  if (source.parent_id != null) {
    const parent = await findCollectionById(db, source.parent_id)
    const parentTranslation = parent
      ? await findCollectionTranslation(db, parent.translation_group, locale)
      : undefined
    if (!parentTranslation) {
      fail(422, 'Translate the parent entry first.')
    }
    parentId = parentTranslation.id
  }

  const row = await createCollection(db, {
    type: source.type,
    title: source.title,
    slug: source.slug,
    status: 'draft',
    fields: source.fields,
    parent_id: parentId,
    menu_order: source.menu_order,
    author_id: actor.id,
    locale,
    translation_group: source.translation_group,
  })

  const slugPath = (await loadCollectionSlugPath(db, collectionSlug, row.id)) || row.slug
  const flags = entryFlags(actor, row, roles)
  const meta = toCollectionMeta(collectionSlug, def)
  const pickers = await loadCollectionDictionaryPickers(db, collectionSlug)
  const dictionaryIds = await selectedDictionaryIds(db, source.id, pickers)
  const homepage = await loadHomepage(db, locale)
  const translations = await listCollectionTranslations(db, row.translation_group)
  const response: CollectionEntryResponse = {
    collection: meta,
    entry: toAdminEntry(row, slugPath, {
      ...flags,
      dictionaryIds,
      ...frontPageFlag(homepage, row),
    }),
    canUpdate: flags.canUpdate,
    canDelete: flags.canDelete,
    dictionaries: pickers,
    translations: translations.map(item => ({ locale: item.locale, id: item.id, status: item.status })),
  }
  if (meta.hierarchical) {
    const parents = await listCollectionParentOptions(db, collectionSlug, row.id, locale)
    response.parents = parents.map(toParentOption)
  }
  return response
})
