import { getCookie, getQuery } from 'h3'
import type { H3Event } from 'h3'
import { useRuntimeConfig } from '#imports'
import {
  isKnownLocale,
  splitPublicLocale,
} from '@katecms/core'
import type { ResolvedLocales } from '@katecms/core'

export const CONTENT_LOCALE_COOKIE = 'katecms-content-locale'

export function getLocalesConfig(): ResolvedLocales {
  return useRuntimeConfig().katecms?.locales ?? {
    enabled: false,
    default: 'en',
    available: [{ name: 'English', code: 'en', flag: '', default: true }],
  }
}

export function contentLocaleFromRequest(event: H3Event): string {
  const locales = getLocalesConfig()
  if (!locales.enabled) {
    return locales.default
  }
  const query = getQuery(event)
  const raw = typeof query.locale === 'string' ? query.locale.trim().toLowerCase() : ''
  if (raw && isKnownLocale(locales, raw)) {
    return raw
  }
  const cookie = getCookie(event, CONTENT_LOCALE_COOKIE)?.trim().toLowerCase() ?? ''
  if (cookie && isKnownLocale(locales, cookie)) {
    return cookie
  }
  return locales.default
}

export function publicLocaleFromPath(path: string): ReturnType<typeof splitPublicLocale> {
  return splitPublicLocale(path, getLocalesConfig())
}
