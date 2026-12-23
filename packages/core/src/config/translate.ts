/** Source string registered with a text domain, like WordPress `__()` . */
export interface TranslatableText {
  text: string
  domain: string
}

/** Saved translations: domain, then source text, then translated text. */
export type TranslationCatalog = Record<string, Record<string, string>>

export function isTranslatableText(value: unknown): value is TranslatableText {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false
  }
  const record = value as { text?: unknown, domain?: unknown }
  return typeof record.text === 'string' && typeof record.domain === 'string'
}

/**
 * Mark a config string for translation.
 * `__('Pages', 'demosite')` keeps the source text and domain until a locale is chosen.
 */
export function __(text: string, domain = 'katecms'): TranslatableText {
  const source = String(text ?? '')
  const key = domain.trim() || 'katecms'
  return { text: source, domain: key }
}

/** Source text of a plain label or a `__()` value. */
export function labelSource(value: unknown): string {
  if (typeof value === 'string') {
    return value
  }
  if (isTranslatableText(value)) {
    return value.text
  }
  return ''
}

/** Translated text for one locale catalog. Missing translations stay as the source. */
export function translateText(value: unknown, catalog?: TranslationCatalog | null): string {
  if (typeof value === 'string') {
    return value
  }
  if (!isTranslatableText(value)) {
    return ''
  }
  const translated = catalog?.[value.domain]?.[value.text]?.trim()
  return translated || value.text
}

/** Walk a config value and collect every `__()` string. */
export function collectTranslatableStrings(value: unknown, seen = new Map<string, TranslatableText>()): TranslatableText[] {
  if (isTranslatableText(value)) {
    seen.set(`${value.domain}\0${value.text}`, { text: value.text, domain: value.domain })
    return [...seen.values()]
  }
  if (!value || typeof value !== 'object') {
    return [...seen.values()]
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      collectTranslatableStrings(item, seen)
    }
    return [...seen.values()]
  }
  for (const item of Object.values(value)) {
    collectTranslatableStrings(item, seen)
  }
  return [...seen.values()]
}
