import { computed, watch } from 'vue'
import { $fetch, useState } from '#imports'
import { readNamedLabels, translateText } from '@katecms/core'
import type { TranslationCatalog } from '@katecms/core'
import { useContentLocale } from './useContentLocale'

/** Translations saved for strings registered with `__()` . */
export function useConfigTranslations() {
  const { locale, locales } = useContentLocale()
  const catalog = useState<TranslationCatalog>('katecms-string-catalog', () => ({}))
  const loadedLocale = useState<string>('katecms-string-catalog-locale', () => '')

  async function refresh() {
    const code = locale.value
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

  watch(locale, () => {
    void refresh()
  }, { immediate: true })

  function tx(value: unknown): string {
    return translateText(value, catalog.value)
  }

  function namedLabel(labels: unknown, fallback: string): string {
    const resolved = readNamedLabels(
      labels as { name: unknown } | Record<string, { name: unknown }> | null,
      locale.value,
      locales.value.default,
    )
    return tx(resolved.name) || fallback
  }

  function namedSingular(labels: unknown, fallback: string): string {
    const resolved = readNamedLabels(
      labels as { name: unknown, singularName?: unknown } | Record<string, { name: unknown, singularName?: unknown }> | null,
      locale.value,
      locales.value.default,
    )
    return tx(resolved.singularName) || tx(resolved.name) || fallback
  }

  return {
    catalog,
    locale: computed(() => locale.value),
    loadedLocale,
    refresh,
    tx,
    namedLabel,
    namedSingular,
  }
}
