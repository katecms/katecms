import {
  deleteOption,
  findCollectionById,
  findOption,
  listCollections,
  listCollectionTranslations,
  loadCollectionSlugPath,
  setOption,
  flattenNamedLabels,
} from '@katecms/core'
import type { CollectionDefinition, Collections } from '@katecms/core'

type CmsDb = Parameters<typeof findOption>[0]

/** Reserved options key. Not an options page from `katecms.options`. */
export const HOMEPAGE_OPTION_KEY = 'katecms.homepage'

export interface HomepageChoice {
  collection: string
  id: number
}

export function publicCollectionChoices(
  collections: Collections,
): Array<{ slug: string, label: string }> {
  return Object.entries(collections)
    .filter(([, def]) => def.public !== false)
    .map(([slug, def]) => ({
      slug,
      label: flattenNamedLabels(def.labels, 'en', 'en').name || slug,
    }))
}

export function readHomepageValue(value: unknown): HomepageChoice | null {
  if (!value || typeof value !== 'object') {
    return null
  }
  const record = value as { collection?: unknown, id?: unknown }
  const collection = typeof record.collection === 'string' ? record.collection.trim() : ''
  const id = typeof record.id === 'number' ? record.id : Number(record.id)
  if (!collection || !Number.isInteger(id) || id <= 0) {
    return null
  }
  return { collection, id }
}

/** Legacy `{ collection, id }` is the default language. A locale map stores one choice per language. */
export function readHomepageMap(value: unknown, defaultLocale = 'en'): Record<string, HomepageChoice> {
  const legacy = readHomepageValue(value)
  if (legacy) {
    return { [defaultLocale]: legacy }
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {}
  }
  const out: Record<string, HomepageChoice> = {}
  for (const [locale, choice] of Object.entries(value as Record<string, unknown>)) {
    const parsed = readHomepageValue(choice)
    if (parsed) {
      out[locale] = parsed
    }
  }
  return out
}

export async function loadHomepage(
  db: CmsDb,
  locale = 'en',
  defaultLocale = 'en',
): Promise<HomepageChoice | null> {
  const row = await findOption(db, HOMEPAGE_OPTION_KEY)
  const map = readHomepageMap(row?.value, defaultLocale)
  return map[locale] ?? null
}

export async function loadHomepageMap(db: CmsDb, defaultLocale = 'en'): Promise<Record<string, HomepageChoice>> {
  const row = await findOption(db, HOMEPAGE_OPTION_KEY)
  return readHomepageMap(row?.value, defaultLocale)
}

export function isHomepageEntry(
  choice: HomepageChoice | null,
  entry: { id: number, type: string },
): boolean {
  return choice != null && choice.id === entry.id && choice.collection === entry.type
}

export function frontPageFlag(
  choice: HomepageChoice | null,
  entry: { id: number, type: string },
): { frontPage: true } | undefined {
  return isHomepageEntry(choice, entry) ? { frontPage: true } : undefined
}

export function homepageCollection(
  collections: Collections,
  slug: string,
): CollectionDefinition | undefined {
  const def = collections[slug]
  if (!def || def.public === false) {
    return undefined
  }
  return def
}

/** Published entries of one public collection, for the settings picker. */
export async function listHomepageEntries(
  db: CmsDb,
  collection: string,
  locale?: string,
): Promise<Array<{ id: number, title: string }>> {
  const rows = await listCollections(db, collection, {
    status: 'published',
    sort: 'title-asc',
    ...(locale ? { locale } : {}),
  })
  return rows.map(row => ({ id: row.id, title: row.title || row.slug }))
}

export async function saveHomepage(
  db: CmsDb,
  collections: Collections,
  choice: HomepageChoice | null,
  locale = 'en',
  defaultLocale = 'en',
): Promise<void> {
  const map = await loadHomepageMap(db, defaultLocale)
  if (!choice) {
    delete map[locale]
  }
  else {
    if (!homepageCollection(collections, choice.collection)) {
      throw new Error('That collection is not public.')
    }
    const row = await findCollectionById(db, choice.id)
    if (!row || row.type !== choice.collection || row.status !== 'published') {
      throw new Error('Choose a published entry from that collection.')
    }
    if (row.locale && row.locale !== locale) {
      throw new Error('Choose an entry in this language.')
    }
    map[locale] = choice
  }
  if (Object.keys(map).length === 0) {
    await deleteOption(db, HOMEPAGE_OPTION_KEY)
    return
  }
  await setOption(db, HOMEPAGE_OPTION_KEY, map)
}

/**
 * Use a published translation as the homepage for its language when that
 * language has no homepage yet and another language already uses a sibling.
 */
export async function assignHomepageFromPublishedTranslation(
  db: CmsDb,
  collections: Collections,
  entry: {
    id: number
    type: string
    locale?: string | null
    status: string
    translation_group?: string | null
  },
  defaultLocale = 'en',
): Promise<HomepageChoice | null> {
  const locale = entry.locale?.trim() || defaultLocale
  const current = await loadHomepage(db, locale, defaultLocale)
  if (current || entry.status !== 'published' || !homepageCollection(collections, entry.type)) {
    return current
  }
  const group = entry.translation_group?.trim() ?? ''
  if (!group) {
    return null
  }
  const map = await loadHomepageMap(db, defaultLocale)
  const translations = await listCollectionTranslations(db, group)
  const siblingIsHomepage = translations.some((item) => {
    if (item.id === entry.id) {
      return false
    }
    const choice = map[item.locale]
    return choice != null && choice.collection === entry.type && choice.id === item.id
  })
  if (!siblingIsHomepage) {
    return null
  }
  const choice = { collection: entry.type, id: entry.id }
  await saveHomepage(db, collections, choice, locale, defaultLocale)
  return choice
}

/** Fill empty languages with published translations of the chosen homepage. */
export async function assignHomepageTranslations(
  db: CmsDb,
  collections: Collections,
  choice: HomepageChoice,
  defaultLocale = 'en',
): Promise<void> {
  const source = await findCollectionById(db, choice.id)
  const group = source?.translation_group?.trim() ?? ''
  if (!source || source.type !== choice.collection || !group) {
    return
  }
  const translations = await listCollectionTranslations(db, group)
  for (const item of translations) {
    if (item.id === choice.id || item.status !== 'published' || !item.locale) {
      continue
    }
    const current = await loadHomepage(db, item.locale, defaultLocale)
    if (current) {
      continue
    }
    await saveHomepage(
      db,
      collections,
      { collection: choice.collection, id: item.id },
      item.locale,
      defaultLocale,
    )
  }
}

export async function homepageSlugPath(
  db: CmsDb,
  collection: string,
  id: number,
): Promise<string> {
  return loadCollectionSlugPath(db, collection, id)
}
