import { defineEventHandler, getRouterParam } from 'h3'
import { useRuntimeConfig } from '#imports'
import { findCollectionById, listCollectionParentOptions, listCollectionTranslations, loadCollectionSlugPath } from '@katecms/core'
import { getDb } from '../../../../utils/db'
import { requireUser } from '../../../../utils/session'
import { requirePermission } from '../../../../utils/permissions'
import {
  entryFlags,
  fail,
  readCollectionSlug,
  readEntryId,
  requireCollection,
  toAdminEntry,
  toCollectionMeta,
  toParentOption,
} from '../../../../utils/collections'
import type { CollectionEntryResponse } from '../../../../../utils/collections'
import {
  loadCollectionDictionaryPickers,
  selectedDictionaryIds,
} from '../../../../utils/dictionaries'
import { frontPageFlag, loadHomepage } from '../../../../utils/homepage'

/** Fetch a single collection entry (including trash). */
export default defineEventHandler(async (event): Promise<CollectionEntryResponse> => {
  const actor = await requireUser(event)
  const collectionSlug = readCollectionSlug(getRouterParam(event, 'collection'))
  const id = readEntryId(getRouterParam(event, 'id'))
  const def = requireCollection(collectionSlug)
  const roles = useRuntimeConfig().katecms?.roles ?? {}
  requirePermission(actor, 'collections', 'read', roles, collectionSlug)

  const db = getDb()
  const row = await findCollectionById(db, id)
  if (!row || row.type !== collectionSlug) {
    fail(404, 'Entry not found.')
  }

  const slugPath = (await loadCollectionSlugPath(db, collectionSlug, id)) || row.slug
  const flags = entryFlags(actor, row, roles)
  const meta = toCollectionMeta(collectionSlug, def)
  const pickers = await loadCollectionDictionaryPickers(db, collectionSlug)
  const dictionaryIds = await selectedDictionaryIds(db, id, pickers)
  const homepage = await loadHomepage(db, row.locale)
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
    const parents = await listCollectionParentOptions(db, collectionSlug, id, row.locale)
    response.parents = parents.map(toParentOption)
  }

  return response
})
