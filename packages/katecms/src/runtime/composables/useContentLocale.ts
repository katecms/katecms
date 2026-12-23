import { computed } from 'vue'
import { useCookie, useRuntimeConfig } from '#imports'

export function useContentLocale() {
  const config = useRuntimeConfig()
  const locales = computed(() => config.public.katecms?.locales ?? {
    enabled: false,
    default: 'en',
    available: [{ name: 'English', code: 'en', flag: '', default: true }],
  })
  const cookie = useCookie<string>('katecms-content-locale', {
    default: () => locales.value.default,
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
    watch: true,
  })
  const locale = computed(() => {
    const code = cookie.value?.trim().toLowerCase() || locales.value.default
    return locales.value.available.some(item => item.code === code) ? code : locales.value.default
  })

  function setLocale(code: string) {
    cookie.value = code
  }

  return { locales, locale, setLocale }
}
