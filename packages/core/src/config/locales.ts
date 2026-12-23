import { normalizePublicPath } from '../rewrite'
import { isTranslatableText, labelSource } from './translate'
import type { CollectionLabels } from './types/collection'
import type { DictionaryLabels } from './types/dictionary'

/** Locale stored for existing rows and used when a language is omitted. */
export const DEFAULT_LOCALE = 'en'

/** Two-letter language code. Region tags are out of scope. */
export const LOCALE_CODE_RE = /^[a-z]{2}$/

/** Admin UI languages that have a JSON catalog. */
export const ADMIN_UI_LOCALES = [
  { code: 'en', name: 'English' },
  { code: 'ru', name: 'Русский' },
] as const

export interface LocaleDefinition {
  name: string
  code: string
  flag?: string
  default?: boolean
}

export type LocalesConfig = LocaleDefinition[]

export interface ResolvedLocale {
  name: string
  code: string
  flag: string
  default: boolean
}

export interface ResolvedLocales {
  /** False when the site did not configure `locales`. Public URLs have no prefix. */
  enabled: boolean
  default: string
  available: ResolvedLocale[]
}

const IMPLICIT_LOCALES: ResolvedLocales = {
  enabled: false,
  default: DEFAULT_LOCALE,
  available: [{ name: 'English', code: DEFAULT_LOCALE, flag: '', default: true }],
}

export function resolveAdminLocale(value?: string | null): { adminLocale: string, warnings: string[] } {
  const code = value?.trim().toLowerCase() ?? ''
  if (!code) {
    return { adminLocale: DEFAULT_LOCALE, warnings: [] }
  }
  if (!LOCALE_CODE_RE.test(code)) {
    return {
      adminLocale: DEFAULT_LOCALE,
      warnings: [`[KateCMS] adminLocale "${value}" must be two letters, like "en". Using "en".`],
    }
  }
  return { adminLocale: code, warnings: [] }
}

export function resolveLocalesConfig(
  config?: LocalesConfig | null,
): { locales: ResolvedLocales, warnings: string[] } {
  if (config == null) {
    return { locales: IMPLICIT_LOCALES, warnings: [] }
  }
  const warnings: string[] = []
  const available: ResolvedLocale[] = []
  const seen = new Set<string>()
  for (const item of config) {
    const code = item?.code?.trim().toLowerCase() ?? ''
    const name = item?.name?.trim() ?? ''
    const flag = item?.flag?.trim() ?? ''
    if (!name) {
      warnings.push(`[KateCMS] Ignoring locale "${item?.code ?? ''}". name is required.`)
      continue
    }
    if (!LOCALE_CODE_RE.test(code)) {
      warnings.push(`[KateCMS] Ignoring locale "${item?.code ?? ''}". Codes are two letters, like "en".`)
      continue
    }
    if (seen.has(code)) {
      continue
    }
    seen.add(code)
    available.push({
      name,
      code,
      flag,
      default: item?.default === true,
    })
  }
  if (available.length === 0) {
    warnings.push('[KateCMS] locales is empty. Content locales are disabled.')
    return { locales: IMPLICIT_LOCALES, warnings }
  }
  const marked = available.find(item => item.default)
  const fallback = marked ?? available[0]!
  if (available.filter(item => item.default).length > 1) {
    warnings.push(`[KateCMS] Several locales are marked default. Using "${fallback.code}".`)
  }
  return {
    locales: {
      enabled: true,
      default: fallback.code,
      available: available.map(item => ({
        ...item,
        default: item.code === fallback.code,
      })),
    },
    warnings,
  }
}

export function localeCodes(locales: ResolvedLocales): string[] {
  return locales.available.map(item => item.code)
}

export function isKnownLocale(locales: ResolvedLocales, code: string): boolean {
  return locales.available.some(item => item.code === code)
}

export function isAdminUiLocale(code: string): boolean {
  return ADMIN_UI_LOCALES.some(item => item.code === code)
}

export interface PublicLocalePath {
  locale: string
  /** Path with a non-default locale prefix removed. */
  path: string
  /** Set when the default language was requested with its prefix. */
  redirect?: string
}

/** Split `/ru/blog/post` into locale `ru` and path `/blog/post`. */
export function splitPublicLocale(path: string, locales: ResolvedLocales): PublicLocalePath {
  const normalized = normalizePublicPath(path)
  if (!locales.enabled) {
    return { locale: locales.default, path: normalized }
  }
  const segments = normalized.split('/').filter(Boolean)
  const head = segments[0]?.toLowerCase() ?? ''
  if (!head || !isKnownLocale(locales, head)) {
    return { locale: locales.default, path: normalized }
  }
  const rest = segments.slice(1)
  const stripped = rest.length === 0 ? '/' : `/${rest.join('/')}`
  if (head === locales.default) {
    return { locale: locales.default, path: stripped, redirect: stripped }
  }
  return { locale: head, path: stripped }
}

/** Add the locale prefix except for the default language and single-locale sites. */
export function prefixPublicPath(path: string, locale: string, locales: ResolvedLocales): string {
  const normalized = normalizePublicPath(path)
  if (!locales.enabled || locale === locales.default || !isKnownLocale(locales, locale)) {
    return normalized
  }
  if (normalized === '/') {
    return `/${locale}`
  }
  return `/${locale}${normalized}`
}

function isLabelName(value: unknown): boolean {
  return typeof value === 'string' || isTranslatableText(value)
}

function isFlatLabels(value: object): value is CollectionLabels | DictionaryLabels {
  return isLabelName((value as { name?: unknown }).name)
}

/** A label object, or a map of locale code to that object. */
export function readNamedLabels<T extends { name: unknown, singularName?: unknown }>(
  labels: T | Record<string, T> | null | undefined,
  locale: string,
  fallbackLocale: string,
): T {
  if (!labels || typeof labels !== 'object') {
    return { name: '' } as T
  }
  if (isFlatLabels(labels)) {
    return labels
  }
  const map = labels as Record<string, T>
  const chosen = map[locale] ?? map[fallbackLocale]
  if (chosen && isLabelName(chosen.name)) {
    return chosen
  }
  const first = Object.values(map).find(item => item && isLabelName(item.name))
  return first ?? ({ name: '' } as T)
}

export function readOptionLabel(
  label: string | Record<string, string> | null | undefined,
  locale: string,
  fallbackLocale: string,
): string {
  if (typeof label === 'string' || isTranslatableText(label)) {
    return labelSource(label)
  }
  if (!label || typeof label !== 'object') {
    return ''
  }
  return label[locale] || label[fallbackLocale] || Object.values(label).find(item => item.trim()) || ''
}

export function flattenNamedLabels<T extends { name: unknown, singularName?: unknown }>(
  labels: T | Record<string, T> | null | undefined,
  locale: string,
  fallbackLocale: string,
): { name: string, singularName: string } {
  const resolved = readNamedLabels(labels, locale, fallbackLocale)
  const name = labelSource(resolved.name)
  return {
    name,
    singularName: labelSource(resolved.singularName) || name,
  }
}
