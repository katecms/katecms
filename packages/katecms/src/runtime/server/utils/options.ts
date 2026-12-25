import { useRuntimeConfig } from '#imports'
import {
  buildFormValues,
  can,
  findOption,
  formatRequiredFieldsError,
  isKnownLocale,
  isMultilingualLocales,
  listOptionsByKey,
  readOptionLabel,
  validateRequiredFields,
} from '@katecms/core'
import type {
  Fields,
  Option,
  OptionFields,
  OptionPageDefinition,
  OptionPages,
  RoleHolder,
  RoleMap,
} from '@katecms/core'
import { fail, readFields } from './collections'
import { getLocalesConfig } from './locale'
import type { AdminOptionMeta } from '../../utils/options'

export { fail, readFields }

export function getOptionPages(): OptionPages {
  return useRuntimeConfig().katecms?.options ?? {}
}

export function getOptionPageDefinition(slug: string): OptionPageDefinition | undefined {
  return getOptionPages()[slug]
}

export function requireOptionPage(slug: string): OptionPageDefinition {
  const page = getOptionPageDefinition(slug)
  if (!page) {
    fail(404, 'Options page not found.')
  }
  return page
}

export function readOptionPageSlug(raw: string | undefined): string {
  const slug = typeof raw === 'string' ? raw.trim() : ''
  if (!slug) {
    fail(400, 'Options page is required.')
  }
  return slug
}

export function toOptionMeta(slug: string, def: OptionPageDefinition): AdminOptionMeta {
  return {
    slug,
    label: readOptionLabel(def.label, 'en', 'en'),
    fields: def.fields ?? {},
  }
}

export function optionPageFields(fields: OptionFields | undefined): Fields {
  return (fields ?? {}) as Fields
}

export function toStoredOptionValues(value: unknown): Record<string, unknown> {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return { ...(value as Record<string, unknown>) }
  }
  return {}
}

export function resolveOptionValues(
  fields: Fields,
  stored: unknown,
): Record<string, unknown> {
  return {
    ...buildFormValues(fields),
    ...toStoredOptionValues(stored),
  }
}

export function requireOptionFields(fields: Fields, values: Record<string, unknown>): void {
  const issues = validateRequiredFields(fields, values)
  if (issues.length > 0) {
    fail(422, formatRequiredFieldsError(issues))
  }
}

export function optionFlags(
  actor: RoleHolder | null,
  roles: RoleMap,
  slug: string,
): { canRead: boolean, canUpdate: boolean } {
  if (!actor) {
    return { canRead: false, canUpdate: false }
  }
  return {
    canRead: can(actor, 'options', 'read', { roles, scope: slug }),
    canUpdate: can(actor, 'options', 'update', { roles, scope: slug }),
  }
}

type CmsDb = Parameters<typeof findOption>[0]

/** Read the stored row, including a leftover locale from before the schema collapse. */

export async function findStoredOptionPage(
  db: CmsDb,
  key: string,
  storedLocale: string,
): Promise<Option | undefined> {
  const row = await findOption(db, key, storedLocale)
  if (row) {
    return row
  }
  const locales = getLocalesConfig()
  if (!locales.enabled && locales.default) {
    return findOption(db, key, locales.default)
  }
  if (locales.enabled && storedLocale === locales.default) {
    return findOption(db, key, '')
  }
  return undefined
}

export async function listOptionPageLocales(
  db: CmsDb,
  key: string,
): Promise<Array<{ locale: string }>> {
  const locales = getLocalesConfig()
  if (!isMultilingualLocales(locales)) {
    return []
  }
  const rows = await listOptionsByKey(db, key)
  const seen = new Set<string>()
  const out: Array<{ locale: string }> = []
  for (const row of rows) {
    const code = row.locale || locales.default
    if (!isKnownLocale(locales, code) || seen.has(code)) {
      continue
    }
    seen.add(code)
    out.push({ locale: code })
  }
  return out
}
