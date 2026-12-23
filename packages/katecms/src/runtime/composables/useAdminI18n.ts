import { computed, watch } from 'vue'
import { useRuntimeConfig } from '#imports'
import { ADMIN_UI_LOCALES, isAdminUiLocale } from '@katecms/core'
import en from '../i18n/en.json'
import ru from '../i18n/ru.json'
import { useAuth } from './useAuth'

const catalogs: Record<string, Record<string, string>> = { en, ru }

const englishToKey = new Map<string, string>()
for (const [key, value] of Object.entries(en)) {
  if (!englishToKey.has(value)) {
    englishToKey.set(value, key)
  }
}

let activeLocale = 'en'

export function adminI18nLocale(): string {
  return activeLocale
}

export function adminDateLocale(locale = activeLocale): string {
  return locale === 'ru' ? 'ru-RU' : 'en-US'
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
  const catalog = catalogs[locale] ?? catalogs.en!
  return catalog[key] || catalogs.en?.[key] || key
}

/** Translate a catalog key or an English source string. */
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
  const catalog = catalogs[locale] ?? catalogs.en!
  if (catalog[text]) {
    return catalog[text]!
  }
  const key = englishToKey.get(text)
  if (key) {
    return lookup(locale, key)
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
