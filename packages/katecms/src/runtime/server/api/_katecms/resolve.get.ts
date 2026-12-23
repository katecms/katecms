import { defineEventHandler, getQuery } from 'h3'
import { useRuntimeConfig } from '#imports'
import {
  buildSlugPathMap,
  can,
  collectionListPaging,
  collectionPerPage,
  countCollections,
  findCollectionById,
  findCollectionBySlugPath,
  listCollections,
  loadCollectionSlugPath,
  matchPublicCollectionRoute,
  normalizePublicPath,
} from '@katecms/core'
import type { CollectionListStatus, CollectionStatus } from '@katecms/core'
import { getDb } from '../../utils/db'
import { getCurrentUser } from '../../utils/session'
import {
  fail,
  getCollectionDefinition,
  getCollections,
  readPage,
  readPerPage,
  toAdminEntry,
  toCollectionMeta,
} from '../../utils/collections'
import { loadAssignedEntryDictionaries } from '../../utils/dictionaries'
import { resolvePublicDictionaryTerm } from '../../utils/public-term'
import { frontPageFlag, loadHomepage } from '../../utils/homepage'
import { publicLocaleFromPath } from '../../utils/locale'
import { localizeRelationFields } from '../../utils/localize-relations'
import {
  isTruthyQueryParam,
  parsePublicStatusParam,
  resolvePublicStatuses,
} from '../../../utils/preview'
import type { ResolveResponse } from '../../../utils/collections'

function listStatusFromPublic(statuses: CollectionStatus[]): CollectionListStatus {
  const published = statuses.includes('published')
  const draft = statuses.includes('draft')
  if (published && draft) {
    return 'active'
  }
  if (draft) {
    return 'draft'
  }
  return 'published'
}

async function resolveHomepage(
  event: Parameters<typeof getCurrentUser>[0],
  query: Record<string, unknown>,
  collections: ReturnType<typeof getCollections>,
): Promise<ResolveResponse | null> {
  const db = getDb()
  const split = publicLocaleFromPath(typeof query.path === 'string' ? query.path : '/')
  const choice = await loadHomepage(db, split.locale)
  if (!choice) {
    return null
  }
  const def = collections[choice.collection]
  if (!def || def.public === false) {
    return null
  }
  const previewRequested = isTruthyQueryParam(query.preview)
  const actor = previewRequested ? await getCurrentUser(event) : null
  const roles = useRuntimeConfig().katecms?.roles ?? {}
  const previewAllowed = actor != null
    && can(actor, 'collections', 'read', { roles, scope: choice.collection })
  const { statuses, preview } = resolvePublicStatuses({
    previewRequested,
    previewAllowed,
    requested: parsePublicStatusParam(query.status),
  })
  const row = await findCollectionById(db, choice.id)
  if (!row || row.type !== choice.collection || row.locale !== split.locale || !statuses.includes(row.status)) {
    return null
  }
  const slugPath = await loadCollectionSlugPath(db, choice.collection, row.id)
  const dictionaries = await loadAssignedEntryDictionaries(db, row.id, choice.collection)
  return {
    kind: 'entry',
    collection: toCollectionMeta(choice.collection, def),
    entry: toAdminEntry(row, slugPath || row.slug, {
      dictionaries,
      ...frontPageFlag(choice, row),
    }),
    preview,
  }
}

/**
 * Public resolve: map a frontend path to a collection entry or archive.
 *
 * Query:
 * - `path` (required) — public URL, e.g. `/inf/about` or archive `/inf`
 * - `preview` — `1`/`true`/`yes` to include drafts when the requester may
 *   `collections:read` the matched collection
 * - `status` — `published`, `draft`, or comma-separated; `draft` is ignored
 *   unless preview is granted. Trash is never returned.
 * - `page` / `perPage` — archive listing only
 *
 * Unauthorized preview requests still resolve published entries only (404 if
 * the path is a draft), so existence is not leaked.
 */
export default defineEventHandler(async (event): Promise<ResolveResponse> => {
  const query = getQuery(event)
  const path = typeof query.path === 'string' ? query.path : ''
  if (!path.trim()) {
    fail(400, 'Missing path.')
  }

  const collections = getCollections()
  const split = publicLocaleFromPath(path)
  if (split.redirect) {
    return {
      kind: 'redirect',
      location: split.redirect,
    }
  }
  const locale = split.locale
  const normalized = normalizePublicPath(split.path)
  if (normalized === '/') {
    const homepage = await resolveHomepage(event, query, collections)
    if (homepage) {
      return homepage
    }
  }

  const matched = matchPublicCollectionRoute(collections, split.path)
  if (!matched) {
    const db = getDb()
    const termPage = await resolvePublicDictionaryTerm(db, split.path, locale)
    if (termPage) {
      return termPage
    }
    fail(404, 'Page not found.')
  }

  const def = getCollectionDefinition(matched.collectionSlug)
  if (!def || def.public === false) {
    fail(404, 'Page not found.')
  }

  const previewRequested = isTruthyQueryParam(query.preview)
  const actor = previewRequested ? await getCurrentUser(event) : null
  const roles = useRuntimeConfig().katecms?.roles ?? {}
  const previewAllowed = actor != null
    && can(actor, 'collections', 'read', { roles, scope: matched.collectionSlug })

  const { statuses, preview } = resolvePublicStatuses({
    previewRequested,
    previewAllowed,
    requested: parsePublicStatusParam(query.status),
  })

  const db = getDb()
  const homepage = await loadHomepage(db, locale)
  const meta = toCollectionMeta(matched.collectionSlug, def)

  if (matched.kind === 'archive') {
    const page = readPage(query.page)
    const perPage = readPerPage(query.perPage, collectionPerPage(def))
    const listStatus = listStatusFromPublic(statuses)
    const [rows, total, pathRows] = await Promise.all([
      listCollections(db, matched.collectionSlug, {
        status: listStatus,
        locale,
        ...collectionListPaging(page, perPage),
      }),
      countCollections(db, matched.collectionSlug, { status: listStatus, locale }),
      db.selectFrom('collections')
        .select(['id', 'slug', 'parent_id'])
        .where('type', '=', matched.collectionSlug)
        .where('locale', '=', locale)
        .execute(),
    ])
    const paths = buildSlugPathMap(pathRows)
    const entries = await Promise.all(rows.map(async (row) => {
      const dictionaries = await loadAssignedEntryDictionaries(db, row.id, matched.collectionSlug)
      return toAdminEntry(row, paths.get(row.id) ?? row.slug, {
        dictionaries,
        ...frontPageFlag(homepage, row),
      })
    }))

    return {
      kind: 'archive',
      collection: meta,
      entries,
      preview,
      page,
      perPage,
      total,
    }
  }

  const row = await findCollectionBySlugPath(
    db,
    matched.collectionSlug,
    matched.segments,
    statuses,
    locale,
  )
  if (!row) {
    fail(404, 'Page not found.')
  }

  const dictionaries = await loadAssignedEntryDictionaries(db, row.id, matched.collectionSlug)
  const localizedFields = await localizeRelationFields(
    db,
    (row.fields ?? {}) as Record<string, unknown>,
    def.fields,
    locale,
    statuses,
  )

  return {
    kind: 'entry',
    collection: meta,
    entry: toAdminEntry({ ...row, fields: localizedFields }, matched.slugPath, {
      dictionaries,
      ...frontPageFlag(homepage, row),
    }),
    preview,
  }
})
