import { computed } from 'vue'
import { useCookie, useRuntimeConfig } from '#imports'
import { ALL_CONTENT_LOCALES, isAllContentLocales, isMultilingualLocales } from '@katecms/core'

export function useContentLocale() {
  const config = useRuntimeConfig()
  const locales = computed(() => config.public.katecms?.locales ?? {
    enabled: false,
    default: 'en',
    available: [{ name: 'English', code: 'en', locale: 'en_US', flag: '', direction: 'ltr', default: true }],
  })
  const cookie = useCookie<string>('katecms-content-locale', {
    default: () => locales.value.default,
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
    watch: true,
  })
  const locale = computed(() => {
    if (!isMultilingualLocales(locales.value)) {
      return locales.value.default
    }
    const code = cookie.value?.trim().toLowerCase() || locales.value.default
    if (isAllContentLocales(code)) {
      return ALL_CONTENT_LOCALES
    }
    return locales.value.available.some(item => item.code === code) ? code : locales.value.default
  })
  const editorLocale = computed(() => (
    isAllContentLocales(locale.value) ? locales.value.default : locale.value
  ))
  const allLanguages = computed(() => isAllContentLocales(locale.value))

  function setLocale(code: string) {
    cookie.value = code
  }

  return { locales, locale, editorLocale, allLanguages, setLocale }
}
