import { computed, getCurrentInstance } from 'vue'
import { /* createError, */ navigateTo, useAsyncData, useNuxtApp, useRequestFetch, useRoute, useRuntimeConfig } from '#imports'
import { prefixPublicPath, resolveArchivePath, splitPublicLocale } from '@katecms/core'
import { publicEntryPath } from '../utils/collections'
import type { AdminEntry, ResolveResponse } from '../utils/collections'
import { isTruthyQueryParam, parsePublicStatusParam } from '../utils/preview'
import { MIRAICMS_COLLECTION_HOOK } from './useKateCmsExtensions'
import type { KateCmsPublicPage } from './useKateCmsExtensions'

const collectionHookTargets = new WeakSet<object>()

function samePublicPath(left: string, right: string): boolean {
  const normalize = (path: string) => {
    const withSlash = path.startsWith('/') ? path : `/${path}`
    return withSlash.length > 1 && withSlash.endsWith('/') ? withSlash.slice(0, -1) : withSlash
  }
  return normalize(left) === normalize(right)
}

function useCurrentPublicPath() {
  const route = useRoute()
  return computed(() => {
    const slugParam = route.params.slug
    if (Array.isArray(slugParam) && slugParam.length > 0) {
      return `/${slugParam.map(String).join('/')}`
    }
    if (typeof slugParam === 'string' && slugParam) {
      return `/${slugParam}`
    }
    const path = route.path || '/'
    return path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path
  })
}

// function resolveFetchError(err: unknown): { statusCode: number, statusMessage: string } {
//   const e = err as {
//     statusCode?: number
//     statusMessage?: string
//     message?: string
//     data?: { statusCode?: number, statusMessage?: string, message?: string }
//   } | null
//
//   const statusCode = e?.data?.statusCode || e?.statusCode || 404
//   const statusMessage = e?.data?.statusMessage
//     || e?.statusMessage
//     || e?.data?.message
//     || 'Page not found.'
//
//   return { statusCode, statusMessage }
// }

function statusQueryValue(
  status: GetCollectionOptions['status'],
): string | undefined {
  if (!status) {
    return undefined
  }
  return Array.isArray(status) ? status.join(',') : status
}

function pageQueryValue(
  value: unknown,
  fallback?: number,
  allowUnlimited = false,
): number | undefined {
  if (
    typeof fallback === 'number'
    && Number.isInteger(fallback)
    && (fallback >= 1 || (allowUnlimited && fallback === -1))
  ) {
    return fallback
  }
  const raw = Array.isArray(value) ? value[0] : value
  const n = Number(raw)
  if (allowUnlimited && n === -1) {
    return -1
  }
  if (!Number.isInteger(n) || n < 1) {
    return undefined
  }
  return n
}

export interface GetCollectionOptions {
  /** Override the path (default: current route). */
  path?: string
  /**
   * Include drafts when the requester may `collections:read` the matched
   * collection. Also read from `?preview=1` on the current route.
   */
  preview?: boolean
  /**
   * Narrow statuses. `draft` is ignored unless preview is granted.
   * Also read from `?status=` on the current route.
   */
  status?: 'published' | 'draft' | Array<'published' | 'draft'>
  /** Archive listing page. Also read from `?page=` on the current route. */
  page?: number
  /**
   * Archive listing page size. Also read from `?perPage=` on the current route.
   * Default: the matched collection's `perPage` (10). `-1` returns every entry.
   */
  perPage?: number
}

/**
 * Resolve the CMS entry or archive for the current (or given) path via
 * collection `rewrite` / `has_archive`.
 *
 * Public pages stay published-only unless `preview` is set (option or
 * `?preview=1`) and the visitor is signed in with read access.
 * Collections with `public: false` do not resolve.
 *
 * A call for the current route emits `katecms:collection` with the resolved
 * page. Addons use that hook to apply document head.
 *
 * @example
 * ```vue
 * <script setup lang="ts">
 * const { entry, link } = await getCollection()
 * const preview = await getCollection({ preview: true, status: 'draft' })
 * const { isArchive, entries } = await getCollection()
 * </script>
 * ```
 */
export async function getCollection(options: GetCollectionOptions = {}) {
  const nuxtApp = useNuxtApp()
  const caller = getCurrentInstance()
  const route = useRoute()
  const currentPath = useCurrentPublicPath()
  const tracksDocument = options.path == null || samePublicPath(options.path, currentPath.value)
  const locales = useRuntimeConfig().public.katecms?.locales ?? {
    enabled: false,
    default: 'en',
    available: [{ name: 'English', code: 'en', locale: 'en_US', flag: '', direction: 'ltr', default: true }],
  }
  const split = computed(() => splitPublicLocale(options.path || currentPath.value, locales))
  const path = computed(() => split.value.path)
  const preview = computed(() => options.preview ?? isTruthyQueryParam(route.query.preview))
  const status = computed(() =>
    statusQueryValue(options.status)
    ?? ((parsePublicStatusParam(route.query.status) ?? []).join(',') || undefined),
  )
  const page = computed(() => pageQueryValue(route.query.page, options.page))
  const perPage = computed(() => pageQueryValue(route.query.perPage, options.perPage, true))
  const requestFetch = useRequestFetch()

  const { data, pending, error, refresh } = await useAsyncData(
    `katecms-resolve:${split.value.locale}:${path.value}:${preview.value ? '1' : '0'}:${status.value ?? ''}:${page.value ?? ''}:${perPage.value ?? ''}`,
    () => requestFetch<ResolveResponse>('/api/_katecms/resolve', {
      query: {
        path: options.path || currentPath.value,
        ...(preview.value ? { preview: '1' } : {}),
        ...(status.value ? { status: status.value } : {}),
        ...(page.value ? { page: page.value } : {}),
        ...(perPage.value ? { perPage: perPage.value } : {}),
      },
    }),
    { watch: [path, preview, status, page, perPage] },
  )

  if (split.value.redirect) {
    await nuxtApp.runWithContext(() => navigateTo(split.value.redirect!, { redirectCode: 301 }))
    return []
  }

  const resolved = data.value
  if (resolved?.kind === 'redirect') {
    await nuxtApp.runWithContext(() => navigateTo(resolved.location, { redirectCode: 301 }))
    return []
  }
  const isArchivePayload = resolved?.kind === 'archive'
  const isTermPayload = resolved?.kind === 'term'
  if (error.value || !resolved || (!isArchivePayload && !isTermPayload && resolved.kind !== 'entry')) {
    // const { statusCode, statusMessage } = resolveFetchError(error.value)
    // throw createError({ statusCode, statusMessage })
    return []
  }
  if (resolved.kind === 'entry' && !resolved.entry) {
    return []
  }
  if (resolved.kind === 'term' && !resolved.term) {
    return []
  }
  if (
    tracksDocument
    && resolved.kind === 'entry'
    && resolved.entry.frontPage
    && !samePublicPath(path.value, '/')
  ) {
    const home = prefixPublicPath('/', split.value.locale, locales)
    const target = resolved.entry.status === 'draft' ? `${home}?preview=1` : home
    await nuxtApp.runWithContext(() => navigateTo(target, { redirectCode: 301 }))
    return []
  }

  const kind = computed(() => data.value?.kind ?? 'entry')
  const isArchive = computed(() => data.value?.kind === 'archive')
  const isTerm = computed(() => data.value?.kind === 'term')
  const entry = computed(() => data.value?.kind === 'entry' ? data.value.entry : null)
  const term = computed(() => data.value?.kind === 'term' ? data.value.term : null)
  const termPath = computed(() => data.value?.kind === 'term' ? data.value.path : null)
  const entries = computed(() => {
    if (data.value?.kind === 'archive' || data.value?.kind === 'term') {
      return data.value.entries
    }
    return []
  })
  const collection = computed(() => {
    const resolvedPage = data.value
    if (resolvedPage?.kind === 'entry' || resolvedPage?.kind === 'archive') {
      return resolvedPage.collection
    }
    return null
  })
  const isPreview = computed(() => {
    const resolvedPage = data.value
    if (resolvedPage?.kind === 'entry' || resolvedPage?.kind === 'archive') {
      return resolvedPage.preview
    }
    return false
  })
  const archivePage = computed(() => data.value?.kind === 'archive' ? data.value.page : 1)
  const archivePerPage = computed(() => data.value?.kind === 'archive' ? data.value.perPage : 0)
  const total = computed(() => data.value?.kind === 'archive' ? data.value.total : 0)
  const link = computed(() => {
    if (data.value?.kind === 'term') {
      return data.value.path
    }
    const meta = collection.value
    if (!meta) {
      return null
    }
    if (data.value?.kind === 'archive') {
      return resolveArchivePath(meta, meta.slug)
    }
    const resolvedEntry = entry.value
    if (!resolvedEntry) {
      return null
    }
    const built = publicEntryPath(meta, resolvedEntry)
    return built ? prefixPublicPath(built.split('?')[0] || built, split.value.locale, locales) + (built.includes('?') ? `?${built.split('?')[1]}` : '') : null
  })

  function permalink(item: AdminEntry): string | null {
    return publicEntryPath(collection.value, item)
  }

  if (tracksDocument && caller && !collectionHookTargets.has(caller)) {
    collectionHookTargets.add(caller)
    const page: KateCmsPublicPage = { isArchive, isTerm, entry, term, collection, link }
    nuxtApp.runWithContext(() => {
      void nuxtApp.callHook(MIRAICMS_COLLECTION_HOOK, page)
    })
  }

  return {
    kind,
    isArchive,
    isTerm,
    entry,
    term,
    termPath,
    entries,
    collection,
    link,
    permalink,
    preview: isPreview,
    page: archivePage,
    perPage: archivePerPage,
    total,
    pending,
    error,
    refresh,
    path,
  }
}
