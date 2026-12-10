import {
  deleteOption,
  findCollectionById,
  findOption,
  listCollections,
  loadCollectionSlugPath,
  setOption,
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
      label: def.labels?.name || slug,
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

export async function loadHomepage(
  db: CmsDb,
): Promise<HomepageChoice | null> {
  const row = await findOption(db, HOMEPAGE_OPTION_KEY)
  return readHomepageValue(row?.value)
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
): Promise<Array<{ id: number, title: string }>> {
  const rows = await listCollections(db, collection, {
    status: 'published',
    sort: 'title-asc',
  })
  return rows.map(row => ({ id: row.id, title: row.title || row.slug }))
}

export async function saveHomepage(
  db: CmsDb,
  collections: Collections,
  choice: HomepageChoice | null,
): Promise<void> {
  if (!choice) {
    await deleteOption(db, HOMEPAGE_OPTION_KEY)
    return
  }
  if (!homepageCollection(collections, choice.collection)) {
    throw new Error('That collection is not public.')
  }
  const row = await findCollectionById(db, choice.id)
  if (!row || row.type !== choice.collection || row.status !== 'published') {
    throw new Error('Choose a published entry from that collection.')
  }
  await setOption(db, HOMEPAGE_OPTION_KEY, choice)
}

export async function homepageSlugPath(
  db: CmsDb,
  collection: string,
  id: number,
): Promise<string> {
  return loadCollectionSlugPath(db, collection, id)
}
