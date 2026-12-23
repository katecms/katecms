import type { Insertable, Kysely, Selectable, Updateable } from 'kysely'
import type { Database, DictionariesTable } from '../client'

export type Dictionary = Selectable<DictionariesTable>
export type NewDictionary = Insertable<DictionariesTable>
export type DictionaryUpdate = Updateable<DictionariesTable>

function definedValues<T extends object>(values: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(values).filter(([, value]) => value !== undefined),
  ) as Partial<T>
}

export async function findDictionaryById(
  db: Kysely<Database>,
  id: number,
): Promise<Dictionary | undefined> {
  return db
    .selectFrom('dictionaries')
    .selectAll()
    .where('id', '=', id)
    .executeTakeFirst()
}

export async function findDictionaryByTypeAndSlug(
  db: Kysely<Database>,
  type: string,
  slug: string,
  locale?: string,
): Promise<Dictionary | undefined> {
  const normalizedType = type.trim()
  const normalizedSlug = slug.trim()
  if (!normalizedType || !normalizedSlug) {
    return undefined
  }
  let query = db
    .selectFrom('dictionaries')
    .selectAll()
    .where('type', '=', normalizedType)
    .where('slug', '=', normalizedSlug)
  const code = locale?.trim()
  if (code) {
    query = query.where('locale', '=', code)
  }
  return query.executeTakeFirst()
}

export async function listDictionaries(
  db: Kysely<Database>,
  type: string,
  locale?: string,
): Promise<Dictionary[]> {
  let query = db
    .selectFrom('dictionaries')
    .selectAll()
    .where('type', '=', type)
  const code = locale?.trim()
  if (code) {
    query = query.where('locale', '=', code)
  }
  return query
    .orderBy('title', 'asc')
    .orderBy('id', 'asc')
    .execute()
}

async function assertDictionaryParentLocale(
  db: Kysely<Database>,
  parentId: number | null | undefined,
  locale: string,
): Promise<void> {
  if (parentId == null) {
    return
  }
  const parent = await findDictionaryById(db, parentId)
  if (parent && parent.locale !== locale) {
    throw new Error('Parent term is in another language.')
  }
}

export async function createDictionary(
  db: Kysely<Database>,
  values: NewDictionary,
): Promise<Dictionary> {
  const locale = values.locale?.trim() || 'en'
  const translationGroup = values.translation_group?.trim() || crypto.randomUUID()
  await assertDictionaryParentLocale(db, values.parent_id, locale)
  return db
    .insertInto('dictionaries')
    .values({
      ...values,
      type: values.type.trim(),
      slug: values.slug.trim(),
      title: values.title.trim(),
      locale,
      translation_group: translationGroup,
    })
    .returningAll()
    .executeTakeFirstOrThrow()
}

export async function updateDictionary(
  db: Kysely<Database>,
  id: number,
  values: DictionaryUpdate,
): Promise<Dictionary | undefined> {
  const { id: _id, ...rest } = values
  const patch = definedValues({
    ...rest,
    ...rest.type !== undefined ? { type: rest.type.trim() } : {},
    ...rest.slug !== undefined ? { slug: rest.slug.trim() } : {},
    ...rest.title !== undefined ? { title: rest.title.trim() } : {},
  })
  if (Object.keys(patch).length === 0) {
    return findDictionaryById(db, id)
  }
  const current = await findDictionaryById(db, id)
  if (!current) {
    return undefined
  }
  if (patch.parent_id !== undefined) {
    await assertDictionaryParentLocale(db, patch.parent_id, patch.locale ?? current.locale)
  }
  return db
    .updateTable('dictionaries')
    .set(patch)
    .where('id', '=', id)
    .returningAll()
    .executeTakeFirst()
}

export async function listDictionaryTranslations(
  db: Kysely<Database>,
  translationGroup: string,
): Promise<Array<Pick<Dictionary, 'id' | 'locale' | 'slug' | 'title'>>> {
  const group = translationGroup.trim()
  if (!group) {
    return []
  }
  return db
    .selectFrom('dictionaries')
    .select(['id', 'locale', 'slug', 'title'])
    .where('translation_group', '=', group)
    .orderBy('locale', 'asc')
    .execute()
}

export async function findDictionaryTranslation(
  db: Kysely<Database>,
  translationGroup: string,
  locale: string,
): Promise<Dictionary | undefined> {
  const group = translationGroup.trim()
  const code = locale.trim()
  if (!group || !code) {
    return undefined
  }
  return db
    .selectFrom('dictionaries')
    .selectAll()
    .where('translation_group', '=', group)
    .where('locale', '=', code)
    .executeTakeFirst()
}

export async function deleteDictionary(
  db: Kysely<Database>,
  id: number,
): Promise<Dictionary | undefined> {
  return db
    .deleteFrom('dictionaries')
    .where('id', '=', id)
    .returningAll()
    .executeTakeFirst()
}
