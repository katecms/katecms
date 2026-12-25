import { getCookie, getQuery } from 'h3'
import type { H3Event } from 'h3'
import { useRuntimeConfig } from '#imports'
import {
  isAllContentLocales,
  isKnownLocale,
  isMultilingualLocales,
  splitPublicLocale,
} from '@katecms/core'
import type { ResolvedLocales } from '@katecms/core'

export const CONTENT_LOCALE_COOKIE = 'katecms-content-locale'

export function getLocalesConfig(): ResolvedLocales {
  return useRuntimeConfig().katecms?.locales ?? {
    enabled: false,
    default: 'en',
    available: [{ name: 'English', code: 'en', locale: 'en_US', flag: '', direction: 'ltr', default: true }],
  }
}

function requestedLocale(event: H3Event): string {
  const locales = getLocalesConfig()
  if (!isMultilingualLocales(locales)) {
    return locales.default
  }
  const query = getQuery(event)
  const raw = typeof query.locale === 'string' ? query.locale.trim().toLowerCase() : ''
  if (raw && (isKnownLocale(locales, raw) || isAllContentLocales(raw))) {
    return raw
  }
  const cookie = getCookie(event, CONTENT_LOCALE_COOKIE)?.trim().toLowerCase() ?? ''
  if (cookie && (isKnownLocale(locales, cookie) || isAllContentLocales(cookie))) {
    return cookie
  }
  return locales.default
}

/** Content language from the query or cookie. May be `all`. */
export function contentLocaleFromRequest(event: H3Event): string {
  return requestedLocale(event)
}

/** Language used when editing one entry, term, options page, or media file. */
export function editorLocaleFromRequest(event: H3Event): string {
  const locale = requestedLocale(event)
  return isAllContentLocales(locale) ? getLocalesConfig().default : locale
}

/** Locale filter for admin lists. `undefined` means every language. */
export function listLocaleFromRequest(event: H3Event): string | undefined {
  const locale = requestedLocale(event)
  return isAllContentLocales(locale) ? undefined : locale
}

export function publicLocaleFromPath(path: string): ReturnType<typeof splitPublicLocale> {
  return splitPublicLocale(path, getLocalesConfig())
}

/**
 * Locale stored on an `options` row.
 * Empty when `katecms.locales` was never configured.
 * A single configured language stores that language code.
 * Public reads pass `path`; the admin editor uses the content-locale cookie.
 */
export function optionStorageLocaleFromRequest(event: H3Event): string {
  const locales = getLocalesConfig()
  if (!locales.enabled) {
    return ''
  }
  if (!isMultilingualLocales(locales)) {
    return locales.default
  }
  const query = getQuery(event)
  const path = typeof query.path === 'string' ? query.path.trim() : ''
  if (path) {
    return publicLocaleFromPath(path).locale
  }
  return editorLocaleFromRequest(event)
}
