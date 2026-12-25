import { defineEventHandler, getRouterParam, readBody } from 'h3'
import { useRuntimeConfig } from '#imports'
import {
  can,
  createDictionary,
  findDictionaryById,
  findDictionaryTranslation,
  isKnownLocale,
  isMultilingualLocales,
  listDictionaries,
  listDictionaryTranslations,
} from '@katecms/core'
import { getDb } from '../../../../../utils/db'
import { requireUser } from '../../../../../utils/session'
import { requirePermission } from '../../../../../utils/permissions'
import {
  fail,
  flattenDictionaryTerms,
  listDictionaryParentOptions,
  readDictionarySlug,
  readEntryId,
  requireDictionary,
  toAdminTerm,
  toDictionaryMeta,
} from '../../../../../utils/dictionaries'
import type { DictionaryTermResponse } from '../../../../../../utils/dictionaries'
import { getLocalesConfig } from '../../../../../utils/locale'

/** Create a translation of a term in another content language. */
export default defineEventHandler(async (event): Promise<DictionaryTermResponse> => {
  const actor = await requireUser(event)
  const dictionarySlug = readDictionarySlug(getRouterParam(event, 'dictionary'))
  const id = readEntryId(getRouterParam(event, 'id'))
  const def = requireDictionary(dictionarySlug)
  const roles = useRuntimeConfig().katecms?.roles ?? {}
  requirePermission(actor, 'dictionaries', 'create', roles, dictionarySlug)
  requirePermission(actor, 'dictionaries', 'update', roles, dictionarySlug)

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
  const source = await findDictionaryById(db, id)
  if (!source || source.type !== dictionarySlug) {
    fail(404, 'Term not found.')
  }
  if (await findDictionaryTranslation(db, source.translation_group, locale)) {
    fail(409, 'This language already has a translation.')
  }

  let parentId: number | null = null
  if (source.parent_id != null) {
    const parent = await findDictionaryById(db, source.parent_id)
    const parentTranslation = parent
      ? await findDictionaryTranslation(db, parent.translation_group, locale)
      : undefined
    if (!parentTranslation) {
      fail(422, 'Translate the parent term first.')
    }
    parentId = parentTranslation.id
  }

  const row = await createDictionary(db, {
    type: source.type,
    title: source.title,
    slug: source.slug,
    fields: source.fields,
    parent_id: parentId,
    locale,
    translation_group: source.translation_group,
  })
  const rows = await listDictionaries(db, dictionarySlug, locale)
  const listed = flattenDictionaryTerms(rows)
  const node = listed.find(item => item.row.id === row.id)
  const translations = await listDictionaryTranslations(db, row.translation_group)
  const canUpdate = can(actor, 'dictionaries', 'update', { roles, scope: dictionarySlug })
  const canDelete = can(actor, 'dictionaries', 'delete', { roles, scope: dictionarySlug })
  return {
    dictionary: toDictionaryMeta(dictionarySlug, def),
    term: toAdminTerm(row, node?.slugPath ?? row.slug, {
      canUpdate,
      canDelete,
      depth: node?.depth,
    }),
    canUpdate,
    canDelete,
    parents: listDictionaryParentOptions(rows, row.id),
    translations: translations.map(item => ({ locale: item.locale, id: item.id })),
  }
})
