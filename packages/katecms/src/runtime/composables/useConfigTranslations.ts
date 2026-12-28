import { computed, watch } from 'vue'
import { $fetch, useRoute, useRuntimeConfig, useState } from '#imports'
import { readNamedLabels, translateText } from '@katecms/core'
import type { TranslationCatalog } from '@katecms/core'
import { useAdminI18n } from './useAdminI18n'
import { useContentLocale } from './useContentLocale'
import { cmsAdminChildPath } from '../utils/cms-paths'

function isPublicAuthPath(path: string): boolean {
  const config = useRuntimeConfig().public.katecms
  const adminPath = config?.adminPath || 'admin'
  const current = path.length > 1 ? path.replace(/\/+$/, '') : path
  return current === cmsAdminChildPath(adminPath, config?.loginPath || 'login')
    || current === cmsAdminChildPath(adminPath, config?.registerPath || 'register')
    || current === cmsAdminChildPath(adminPath, 'forgot')
    || current === cmsAdminChildPath(adminPath, 'reset')
}

/** Translations saved for strings registered with `__()` . */
export function useConfigTranslations() {
  const { locale: adminLocale } = useAdminI18n()
  const { locales } = useContentLocale()
  const route = useRoute()
  const catalog = useState<TranslationCatalog>('katecms-string-catalog', () => ({}))
  const loadedLocale = useState<string>('katecms-string-catalog-locale', () => '')

  async function refresh() {
    const code = adminLocale.value
    if (isPublicAuthPath(route.path)) {
      catalog.value = {}
      loadedLocale.value = code
      return
    }
    try {
      const res = await $fetch<{ catalog: TranslationCatalog }>('/api/_katecms/translations', {
        query: { locale: code },
      })
      catalog.value = res.catalog ?? {}
      loadedLocale.value = code
    }
    catch {
      catalog.value = {}
      loadedLocale.value = code
    }
  }

  watch(adminLocale, () => {
    void refresh()
  }, { immediate: true })

  function tx(value: unknown): string {
    return translateText(value, catalog.value)
  }

  function namedLabel(labels: unknown, fallback: string): string {
    const resolved = readNamedLabels(
      labels as { name: unknown } | Record<string, { name: unknown }> | null,
      adminLocale.value,
      locales.value.default,
    )
    return tx(resolved.name) || fallback
  }

  function namedSingular(labels: unknown, fallback: string): string {
    const resolved = readNamedLabels(
      labels as { name: unknown, singularName?: unknown } | Record<string, { name: unknown, singularName?: unknown }> | null,
      adminLocale.value,
      locales.value.default,
    )
    return tx(resolved.singularName) || tx(resolved.name) || fallback
  }

  return {
    catalog,
    locale: computed(() => adminLocale.value),
    loadedLocale,
    refresh,
    tx,
    namedLabel,
    namedSingular,
  }
}
