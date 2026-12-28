import { computed, watch } from 'vue'
import { useRuntimeConfig } from '#imports'
import { ADMIN_UI_LOCALES, adminUiDateLocale, isAdminUiLocale } from '@katecms/core'
import { useAuth } from './useAuth'

const catalogModules = import.meta.glob('../i18n/*.json', { eager: true, import: 'default' })

const catalogs: Record<string, Record<string, string>> = {}
for (const [path, catalog] of Object.entries(catalogModules)) {
  const code = /\/([a-z]{2})\.json$/.exec(path)?.[1]
  if (code && code !== 'en' && catalog && typeof catalog === 'object') {
    catalogs[code] = catalog as Record<string, string>
  }
}

let activeLocale = 'en'

export function adminI18nLocale(): string {
  return activeLocale
}

export function adminDateLocale(locale = activeLocale): string {
  return adminUiDateLocale(locale)
}

function interpolate(text: string, vars?: Record<string, string | number>): string {
  if (!vars) {
    return text
  }
  return text.replace(/\{(\w+)\}/g, (_, name: string) => {
    const value = vars[name]
    return value == null ? '' : String(value)
  })
}

function lookup(locale: string, key: string): string {
  return catalogs[locale]?.[key] || key
}

/** Translate an English source string. Missing translations stay in English. */
export function translateAdminText(
  key: string,
  vars?: Record<string, string | number>,
  locale = activeLocale,
): string {
  return interpolate(lookup(locale, key), vars)
}

/** Translate a server or fallback message that was written in English. */
export function translateAdminSource(text: string, locale = activeLocale): string {
  if (!text) {
    return text
  }
  const translated = lookup(locale, text)
  if (translated !== text) {
    return translated
  }
  const required = /^(.+) is required\.$/.exec(text)
  if (required) {
    return translateAdminText('{label} is required.', { label: required[1]! }, locale)
  }
  const requiredList = /^Please fill in the required fields: (.+)\.$/.exec(text)
  if (requiredList) {
    return translateAdminText('Please fill in the required fields: {labels}.', { labels: requiredList[1]! }, locale)
  }
  const password = /^Password must be at least (\d+) characters\.$/.exec(text)
  if (password) {
    return translateAdminText('Password must be at least {count} characters.', { count: password[1]! }, locale)
  }
  const passwordMax = /^Password must not exceed (\d+) characters\.$/.exec(text)
  if (passwordMax) {
    return translateAdminText('Password must not exceed {count} characters.', { count: passwordMax[1]! }, locale)
  }
  const tooMany = /^Too many attempts\. Try again in (\d+) sec\.$/.exec(text)
  if (tooMany) {
    return translateAdminText('Too many attempts. Try again in {count} sec.', { count: tooMany[1]! }, locale)
  }
  return text
}

export function useAdminI18n() {
  const config = useRuntimeConfig()
  const { user } = useAuth()
  const fallback = config.public.katecms?.adminLocale || 'en'
  const locale = computed(() => {
    const chosen = user.value?.locale?.trim().toLowerCase() || fallback
    return isAdminUiLocale(chosen) ? chosen : 'en'
  })

  watch(locale, (value) => {
    activeLocale = value
  }, { immediate: true })

  function t(key: string, vars?: Record<string, string | number>): string {
    return translateAdminText(key, vars, locale.value)
  }

  return {
    locale,
    locales: ADMIN_UI_LOCALES,
    t,
    dateLocale: computed(() => adminDateLocale(locale.value)),
  }
}
