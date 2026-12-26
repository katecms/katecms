import { normalizePublicPath } from '../rewrite'
import { isTranslatableText, labelSource, type TranslatableText } from './translate'
import type { CollectionLabels, DictionaryLabels } from './types'


/** Locale stored for existing rows and used when a language is omitted. */
export const DEFAULT_LOCALE = 'en'

/** Two-letter language code. Region tags are out of scope. */
export const LOCALE_CODE_RE = /^[a-z]{2}$/

export type LocaleDirection = 'ltr' | 'rtl'

export interface AdminUiLocale {
  code: string
  name: string
  locale: string
  flag?: string
  direction: LocaleDirection
}

/** Admin UI languages. English is the source; other codes load `i18n/{code}.json`. */
export const ADMIN_UI_LOCALES: readonly AdminUiLocale[] = [
  { code: 'en', name: 'English', locale: 'en_US', direction: 'ltr' },
  { code: 'ru', name: 'Русский', locale: 'ru_RU', direction: 'ltr' },
  { code: 'af', name: 'Afrikaans', locale: 'af_ZA', direction: 'ltr' },
  { code: 'am', name: 'አማርኛ', locale: 'am_ET', direction: 'ltr' },
  { code: 'an', name: 'Aragonés', locale: 'an_ES', direction: 'ltr' },
  { code: 'ar', name: 'العربية', locale: 'ar_SA', direction: 'rtl' },
  { code: 'as', name: 'অসমীয়া', locale: 'as_IN', direction: 'ltr' },
  { code: 'az', name: 'Azərbaycan dili', locale: 'az_AZ', direction: 'ltr' },
  { code: 'be', name: 'Беларуская мова', locale: 'be_BY', direction: 'ltr' },
  { code: 'bg', name: 'Български', locale: 'bg_BG', direction: 'ltr' },
  { code: 'bn', name: 'বাংলা', locale: 'bn_BD', direction: 'ltr' },
  { code: 'bo', name: 'བོད་ཡིག', locale: 'bo_CN', direction: 'ltr' },
  { code: 'bs', name: 'Bosanski', locale: 'bs_BA', direction: 'ltr' },
  { code: 'ca', name: 'Català', locale: 'ca_ES', direction: 'ltr' },
  { code: 'cs', name: 'Čeština', locale: 'cs_CZ', direction: 'ltr' },
  { code: 'cy', name: 'Cymraeg', locale: 'cy_GB', direction: 'ltr' },
  { code: 'da', name: 'Dansk', locale: 'da_DK', direction: 'ltr' },
  { code: 'de', name: 'Deutsch', locale: 'de_DE', direction: 'ltr' },
  { code: 'dz', name: 'རྫོང་ཁ', locale: 'dz_BT', direction: 'ltr' },
  { code: 'el', name: 'Ελληνικά', locale: 'el_GR', direction: 'ltr' },
  { code: 'eo', name: 'Esperanto', locale: '', flag: '/_katecms/flags/eu.png', direction: 'ltr' },
  { code: 'es', name: 'Español', locale: 'es_ES', direction: 'ltr' },
  { code: 'et', name: 'Eesti', locale: 'et_EE', direction: 'ltr' },
  { code: 'eu', name: 'Euskara', locale: 'eu_ES', direction: 'ltr' },
  { code: 'fa', name: 'فارسی', locale: 'fa_IR', direction: 'rtl' },
  { code: 'fi', name: 'Suomi', locale: 'fi_FI', direction: 'ltr' },
  { code: 'fo', name: 'Føroyskt', locale: 'fo_FO', direction: 'ltr' },
  { code: 'fr', name: 'Français', locale: 'fr_FR', direction: 'ltr' },
  { code: 'fy', name: 'Frysk', locale: 'fy_NL', direction: 'ltr' },
  { code: 'gd', name: 'Gàidhlig', locale: 'gd_GB', direction: 'ltr' },
  { code: 'gl', name: 'Galego', locale: 'gl_ES', direction: 'ltr' },
  { code: 'gu', name: 'ગુજરાતી', locale: 'gu_IN', direction: 'ltr' },
  { code: 'he', name: 'עִבְרִית', locale: 'he_IL', direction: 'rtl' },
  { code: 'hi', name: 'हिन्दी', locale: 'hi_IN', direction: 'ltr' },
  { code: 'hr', name: 'Hrvatski', locale: 'hr_HR', direction: 'ltr' },
  { code: 'hu', name: 'Magyar', locale: 'hu_HU', direction: 'ltr' },
  { code: 'hy', name: 'Հայերեն', locale: 'hy_AM', direction: 'ltr' },
  { code: 'id', name: 'Bahasa Indonesia', locale: 'id_ID', direction: 'ltr' },
  { code: 'is', name: 'Íslenska', locale: 'is_IS', direction: 'ltr' },
  { code: 'it', name: 'Italiano', locale: 'it_IT', direction: 'ltr' },
  { code: 'ja', name: '日本語', locale: 'ja_JP', direction: 'ltr' },
  { code: 'jv', name: 'Basa Jawa', locale: 'jv_ID', direction: 'ltr' },
  { code: 'ka', name: 'ქართული', locale: 'ka_GE', direction: 'ltr' },
  { code: 'kk', name: 'Қазақ тілі', locale: 'kk_KZ', direction: 'ltr' },
  { code: 'km', name: 'ភាសាខ្មែរ', locale: 'km_KH', direction: 'ltr' },
  { code: 'kn', name: 'ಕನ್ನಡ', locale: 'kn_IN', direction: 'ltr' },
  { code: 'ko', name: '한국어', locale: 'ko_KR', direction: 'ltr' },
  { code: 'ku', name: 'Kurdî', locale: 'ku_TR', direction: 'ltr' },
  { code: 'ky', name: 'Кыргызча', locale: 'ky_KG', direction: 'ltr' },
  { code: 'lg', name: 'Oluganda', locale: 'lg_UG', direction: 'ltr' },
  { code: 'lo', name: 'ພາສາລາວ', locale: 'lo_LA', direction: 'ltr' },
  { code: 'lt', name: 'Lietuvių kalba', locale: 'lt_LT', direction: 'ltr' },
  { code: 'lv', name: 'Latviešu valoda', locale: 'lv_LV', direction: 'ltr' },
  { code: 'mk', name: 'Македонски јазик', locale: 'mk_MK', direction: 'ltr' },
  { code: 'ml', name: 'മലയാളം', locale: 'ml_IN', direction: 'ltr' },
  { code: 'mn', name: 'Монгол', locale: 'mn_MN', direction: 'ltr' },
  { code: 'mr', name: 'मराठी', locale: 'mr_IN', direction: 'ltr' },
  { code: 'ms', name: 'Bahasa Melayu', locale: 'ms_MY', direction: 'ltr' },
  { code: 'my', name: 'ဗမာစာ', locale: 'my_MM', direction: 'ltr' },
  { code: 'nb', name: 'Norsk bokmål', locale: 'nb_NO', direction: 'ltr' },
  { code: 'ne', name: 'नेपाली', locale: 'ne_NP', direction: 'ltr' },
  { code: 'nl', name: 'Nederlands', locale: 'nl_NL', direction: 'ltr' },
  { code: 'nn', name: 'Norsk nynorsk', locale: 'nn_NO', direction: 'ltr' },
  { code: 'oc', name: 'Occitan', locale: 'oc_FR', direction: 'ltr' },
  { code: 'pa', name: 'ਪੰਜਾਬੀ', locale: 'pa_IN', direction: 'ltr' },
  { code: 'pl', name: 'Polski', locale: 'pl_PL', direction: 'ltr' },
  { code: 'ps', name: 'پښتو', locale: 'ps_AF', direction: 'rtl' },
  { code: 'pt', name: 'Português', locale: 'pt_PT', direction: 'ltr' },
  { code: 'ro', name: 'Română', locale: 'ro_RO', direction: 'ltr' },
  { code: 'sd', name: 'سنڌي', locale: 'sd_PK', direction: 'rtl' },
  { code: 'si', name: 'සිංහල', locale: 'si_LK', direction: 'ltr' },
  { code: 'sk', name: 'Slovenčina', locale: 'sk_SK', direction: 'ltr' },
  { code: 'sl', name: 'Slovenščina', locale: 'sl_SI', direction: 'ltr' },
  { code: 'so', name: 'Afsoomaali', locale: 'so_SO', direction: 'ltr' },
  { code: 'sq', name: 'Shqip', locale: 'sq_AL', direction: 'ltr' },
  { code: 'sr', name: 'Српски језик', locale: 'sr_RS', direction: 'ltr' },
  { code: 'sv', name: 'Svenska', locale: 'sv_SE', direction: 'ltr' },
  { code: 'sw', name: 'Kiswahili', locale: 'sw_KE', direction: 'ltr' },
  { code: 'ta', name: 'தமிழ்', locale: 'ta_IN', direction: 'ltr' },
  { code: 'te', name: 'తెలుగు', locale: 'te_IN', direction: 'ltr' },
  { code: 'th', name: 'ไทย', locale: 'th_TH', direction: 'ltr' },
  { code: 'tl', name: 'Tagalog', locale: 'tl_PH', direction: 'ltr' },
  { code: 'tr', name: 'Türkçe', locale: 'tr_TR', direction: 'ltr' },
  { code: 'tt', name: 'Татар теле', locale: 'tt_RU', direction: 'ltr' },
  { code: 'ty', name: 'Reo Tahiti', locale: 'ty_PF', direction: 'ltr' },
  { code: 'ug', name: 'ئۇيغۇرچە', locale: 'ug_CN', direction: 'rtl' },
  { code: 'uk', name: 'Українська', locale: 'uk_UA', direction: 'ltr' },
  { code: 'ur', name: 'اردو', locale: 'ur_PK', direction: 'rtl' },
  { code: 'uz', name: 'O‘zbekcha', locale: 'uz_UZ', direction: 'ltr' },
  { code: 'vi', name: 'Tiếng Việt', locale: 'vi_VN', direction: 'ltr' },
  { code: 'yo', name: 'Yorùbá', locale: 'yo_NG', direction: 'ltr' },
  { code: 'zh', name: '简体中文', locale: 'zh_CN', direction: 'ltr' },
]

/** Content-language cookie value that lists every locale. */
export const ALL_CONTENT_LOCALES = 'all'

export interface LocaleDefinition {
  name: string | TranslatableText
  code: string
  /** BCP 47-style tag used to pick a country flag, for example `en_US`. */
  locale?: string
  flag?: string
  /** Text direction. Default: `ltr`. */
  direction?: LocaleDirection
  default?: boolean
}

export type LocalesConfig = LocaleDefinition[]

export interface ResolvedLocale {
  name: string | TranslatableText
  code: string
  locale: string
  flag: string
  direction: LocaleDirection
  default: boolean
}

export interface ResolvedLocales {
  /** False when the site did not configure `locales`. Public URLs have no prefix. */
  enabled: boolean
  default: string
  available: ResolvedLocale[]
}

/** True when `locales` lists two or more content languages. */
export function isMultilingualLocales(locales: ResolvedLocales | null | undefined): boolean {
  return Boolean(locales?.enabled && locales.available.length >= 2)
}

const IMPLICIT_LOCALES: ResolvedLocales = {
  enabled: false,
  default: DEFAULT_LOCALE,
  available: [{ name: 'English', code: DEFAULT_LOCALE, locale: 'en_US', flag: '', direction: 'ltr', default: true }],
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
  if (!isAdminUiLocale(code)) {
    return {
      adminLocale: DEFAULT_LOCALE,
      warnings: [`[KateCMS] adminLocale "${value}" is not an admin interface language. Using "en".`],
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
    const name = resolvedLocaleName(item?.name)
    const flag = item?.flag?.trim() ?? ''
    const locale = normalizeLocaleTag(item?.locale, code)
    const direction = normalizeDirection(item?.direction, code, warnings)
    if (!labelSource(name).trim()) {
      warnings.push(`[KateCMS] Ignoring locale "${item?.code ?? ''}". name is required.`)
      continue
    }
    if (!LOCALE_CODE_RE.test(code)) {
      warnings.push(`[KateCMS] Ignoring locale "${item?.code ?? ''}". Codes are two letters, like "en".`)
      continue
    }
    if (item?.locale?.trim() && !locale) {
      warnings.push(`[KateCMS] Ignoring locale tag "${item.locale}" for "${code}". Use a tag like "en_US".`)
    }
    if (seen.has(code)) {
      continue
    }
    seen.add(code)
    available.push({
      name,
      code,
      locale: locale || defaultLocaleTag(code),
      flag,
      direction,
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

export function localeDirection(locales: ResolvedLocales | null | undefined, code: string): LocaleDirection {
  const match = locales?.available.find(item => item.code === code)
  return match?.direction === 'rtl' ? 'rtl' : 'ltr'
}

function normalizeDirection(
  value: unknown,
  code: string,
  warnings: string[],
): LocaleDirection {
  if (value == null || value === '') {
    return 'ltr'
  }
  const raw = String(value).trim().toLowerCase()
  if (raw === 'ltr' || raw === 'rtl') {
    return raw
  }
  warnings.push(`[KateCMS] Ignoring direction "${String(value)}" for "${code}". Use "ltr" or "rtl".`)
  return 'ltr'
}

export function isAllContentLocales(code: string): boolean {
  return code.trim().toLowerCase() === ALL_CONTENT_LOCALES
}

/** Country code for a bundled flag file, from `en_US` or the language code. */
export function localeCountryCode(localeTag: string, languageCode = ''): string {
  const tag = localeTag.trim()
  const region = /[_-]([A-Za-z]{2})$/.exec(tag)
  if (region) {
    return region[1]!.toLowerCase()
  }
  const code = (languageCode || tag).trim().toLowerCase()
  return LOCALE_CODE_RE.test(code) ? code : ''
}

function defaultLocaleTag(code: string): string {
  if (code === 'en') {
    return 'en_US'
  }
  return `${code}_${code.toUpperCase()}`
}

function normalizeLocaleTag(value: string | undefined, code: string): string {
  const raw = value?.trim() ?? ''
  if (!raw) {
    return ''
  }
  const match = /^([A-Za-z]{2})[_-]([A-Za-z]{2})$/.exec(raw)
  if (!match) {
    return ''
  }
  const language = match[1]!.toLowerCase()
  const region = match[2]!.toUpperCase()
  if (language !== code) {
    return ''
  }
  return `${language}_${region}`
}

export function isAdminUiLocale(code: string): boolean {
  return ADMIN_UI_LOCALES.some(item => item.code === code)
}

export function adminUiLocale(code: string): AdminUiLocale | undefined {
  return ADMIN_UI_LOCALES.find(item => item.code === code)
}

export function adminUiDirection(code: string): LocaleDirection {
  return adminUiLocale(code)?.direction === 'rtl' ? 'rtl' : 'ltr'
}

export function adminUiDateLocale(code: string): string {
  const tag = adminUiLocale(code)?.locale?.trim()
  return tag ? tag.replace('_', '-') : 'en-US'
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
  if (!isMultilingualLocales(locales)) {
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
  if (!isMultilingualLocales(locales) || locale === locales.default || !isKnownLocale(locales, locale)) {
    return normalized
  }
  if (normalized === '/') {
    return `/${locale}`
  }
  return `/${locale}${normalized}`
}

function resolvedLocaleName(value: unknown): string | TranslatableText {
  if (isTranslatableText(value)) {
    return { text: value.text.trim(), domain: value.domain }
  }
  return typeof value === 'string' ? value.trim() : ''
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
  label: string | TranslatableText | Record<string, string> | null | undefined,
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
