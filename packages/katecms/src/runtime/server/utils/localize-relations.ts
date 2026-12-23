import {
  findCollectionById,
  findCollectionTranslation,
} from '@katecms/core'
import type { Fields } from '@katecms/core'

type CmsDb = Parameters<typeof findCollectionById>[0]

const RELATION_TYPES = new Set(['post_object', 'page_link', 'relationship'])

function asIds(value: unknown): number[] {
  if (typeof value === 'number' && Number.isInteger(value) && value > 0) {
    return [value]
  }
  if (Array.isArray(value)) {
    return value.flatMap(item => asIds(item))
  }
  if (value && typeof value === 'object' && 'id' in value) {
    return asIds((value as { id: unknown }).id)
  }
  return []
}

async function localizeId(
  db: CmsDb,
  id: number,
  locale: string,
  visible: Set<string>,
): Promise<number | null> {
  const row = await findCollectionById(db, id)
  if (!row) {
    return null
  }
  if (row.locale === locale) {
    return visible.has(row.status) ? row.id : null
  }
  const sibling = await findCollectionTranslation(db, row.translation_group, locale)
  if (!sibling || !visible.has(sibling.status)) {
    return null
  }
  return sibling.id
}

/** Replace stored relation ids with the sibling in `locale`, or drop the link. */
export async function localizeRelationFields(
  db: CmsDb,
  fields: Record<string, unknown>,
  schema: Fields | undefined,
  locale: string,
  statuses: string[],
): Promise<Record<string, unknown>> {
  if (!schema) {
    return fields
  }
  const visible = new Set(statuses)
  const next = { ...fields }
  for (const [key, field] of Object.entries(schema)) {
    if (!RELATION_TYPES.has(field.type) || !(key in next)) {
      continue
    }
    const ids = asIds(next[key])
    const localized: number[] = []
    for (const id of ids) {
      const mapped = await localizeId(db, id, locale, visible)
      if (mapped != null) {
        localized.push(mapped)
      }
    }
    if (Array.isArray(next[key])) {
      next[key] = localized
    }
    else if (localized.length === 0) {
      next[key] = null
    }
    else {
      next[key] = localized[0]
    }
  }
  return next
}
