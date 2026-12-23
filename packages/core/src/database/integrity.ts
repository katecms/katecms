import type { Kysely } from 'kysely'
import type { Database } from './client/schema'

export interface IntegrityIssue {
  code: string
  table: string
  id: number
  message: string
}

export interface IntegrityReport {
  ok: boolean
  issues: IntegrityIssue[]
}

interface ParentRow {
  id: number
  parent_id: number | null
  type: string
  status?: string
}

function issue(code: string, table: string, id: number, message: string): IntegrityIssue {
  return { code, table, id, message }
}

function parentCycles(rows: ParentRow[]): number[] {
  const parentOf = new Map(rows.map(row => [row.id, row.parent_id]))
  const cyclic: number[] = []
  for (const row of rows) {
    const seen = new Set<number>()
    let cursor: number | null = row.id
    while (cursor != null) {
      if (seen.has(cursor) || seen.size > 1000) {
        cyclic.push(row.id)
        break
      }
      seen.add(cursor)
      const next = parentOf.get(cursor)
      cursor = next === undefined ? null : next
    }
  }
  return cyclic
}

/**
 * Read-only scan for rows the schema would reject: missing parents and authors,
 * a parent of another type or in the trash, a hierarchy cycle, a published
 * entry without `published_at`. Does not update the database.
 */
export async function checkDatabaseIntegrity(db: Kysely<Database>): Promise<IntegrityReport> {
  const issues: IntegrityIssue[] = []

  const published = await db
    .selectFrom('collections')
    .select('id')
    .where('status', '=', 'published')
    .where('published_at', 'is', null)
    .execute()
  for (const row of published) {
    issues.push(issue(
      'published-without-date',
      'collections',
      row.id,
      'Published entry has no published_at.',
    ))
  }

  const authorOrphans = await db
    .selectFrom('collections')
    .leftJoin('users', 'users.id', 'collections.author_id')
    .select('collections.id as id')
    .where('collections.author_id', 'is not', null)
    .where('users.id', 'is', null)
    .execute()
  for (const row of authorOrphans) {
    issues.push(issue('orphan-author', 'collections', row.id, 'author_id does not match a user.'))
  }

  const collectionParents = await db
    .selectFrom('collections as child')
    .leftJoin('collections as parent', 'parent.id', 'child.parent_id')
    .select([
      'child.id as id',
      'child.parent_id as parent_id',
      'child.type as type',
      'parent.id as parentId',
      'parent.type as parentType',
      'parent.status as parentStatus',
      'child.locale as locale',
      'parent.locale as parentLocale',
    ])
    .where('child.parent_id', 'is not', null)
    .execute()

  const collectionRows: ParentRow[] = []
  for (const row of collectionParents) {
    collectionRows.push({ id: row.id, parent_id: row.parent_id, type: row.type })
    if (row.parentId == null) {
      issues.push(issue('orphan-parent', 'collections', row.id, 'parent_id does not match an entry.'))
      continue
    }
    if (row.parentType !== row.type) {
      issues.push(issue('parent-type', 'collections', row.id, 'Parent entry has a different type.'))
    }
    if (row.parentStatus === 'trash') {
      issues.push(issue('parent-trash', 'collections', row.id, 'Parent entry is in the trash.'))
    }
    if (row.parentLocale && row.locale !== row.parentLocale) {
      issues.push(issue('parent-locale', 'collections', row.id, 'Parent entry is in another language.'))
    }
  }
  for (const id of parentCycles(collectionRows)) {
    issues.push(issue('hierarchy-cycle', 'collections', id, 'Entry hierarchy contains a cycle.'))
  }

  const mediaAuthors = await db
    .selectFrom('media')
    .leftJoin('users', 'users.id', 'media.uploaded_by')
    .select('media.id as id')
    .where('media.uploaded_by', 'is not', null)
    .where('users.id', 'is', null)
    .execute()
  for (const row of mediaAuthors) {
    issues.push(issue('orphan-uploader', 'media', row.id, 'uploaded_by does not match a user.'))
  }

  const revisionEntries = await db
    .selectFrom('collection_revisions')
    .leftJoin('collections', 'collections.id', 'collection_revisions.collection_id')
    .select('collection_revisions.id as id')
    .where('collections.id', 'is', null)
    .execute()
  for (const row of revisionEntries) {
    issues.push(issue('orphan-revision', 'collection_revisions', row.id, 'Revision points at a missing entry.'))
  }

  const revisionAuthors = await db
    .selectFrom('collection_revisions')
    .leftJoin('users', 'users.id', 'collection_revisions.author_id')
    .select('collection_revisions.id as id')
    .where('collection_revisions.author_id', 'is not', null)
    .where('users.id', 'is', null)
    .execute()
  for (const row of revisionAuthors) {
    issues.push(issue('orphan-revision-author', 'collection_revisions', row.id, 'Revision author_id does not match a user.'))
  }

  const metaOrphans = await db
    .selectFrom('collection_meta')
    .leftJoin('collections', 'collections.id', 'collection_meta.collection_id')
    .select('collection_meta.collection_id as id')
    .where('collections.id', 'is', null)
    .execute()
  for (const row of metaOrphans) {
    issues.push(issue('orphan-meta', 'collection_meta', row.id, 'Meta points at a missing entry.'))
  }

  const dictionaryParents = await db
    .selectFrom('dictionaries as child')
    .leftJoin('dictionaries as parent', 'parent.id', 'child.parent_id')
    .select([
      'child.id as id',
      'child.parent_id as parent_id',
      'child.type as type',
      'parent.id as parentId',
      'parent.type as parentType',
      'child.locale as locale',
      'parent.locale as parentLocale',
    ])
    .where('child.parent_id', 'is not', null)
    .execute()
  const dictionaryRows: ParentRow[] = []
  for (const row of dictionaryParents) {
    dictionaryRows.push({ id: row.id, parent_id: row.parent_id, type: row.type })
    if (row.parentId == null) {
      issues.push(issue('orphan-parent', 'dictionaries', row.id, 'parent_id does not match a term.'))
      continue
    }
    if (row.parentType !== row.type) {
      issues.push(issue('parent-type', 'dictionaries', row.id, 'Parent term has a different type.'))
    }
    if (row.parentLocale && row.locale !== row.parentLocale) {
      issues.push(issue('parent-locale', 'dictionaries', row.id, 'Parent term is in another language.'))
    }
  }
  for (const id of parentCycles(dictionaryRows)) {
    issues.push(issue('hierarchy-cycle', 'dictionaries', id, 'Term hierarchy contains a cycle.'))
  }

  const linkEntries = await db
    .selectFrom('collection_dictionaries')
    .leftJoin('collections', 'collections.id', 'collection_dictionaries.collection_id')
    .select('collection_dictionaries.collection_id as id')
    .where('collections.id', 'is', null)
    .execute()
  for (const row of linkEntries) {
    issues.push(issue('orphan-entry-link', 'collection_dictionaries', row.id, 'Link points at a missing entry.'))
  }

  const linkTerms = await db
    .selectFrom('collection_dictionaries')
    .leftJoin('dictionaries', 'dictionaries.id', 'collection_dictionaries.dictionary_id')
    .select('collection_dictionaries.dictionary_id as id')
    .where('dictionaries.id', 'is', null)
    .execute()
  for (const row of linkTerms) {
    issues.push(issue('orphan-term-link', 'collection_dictionaries', row.id, 'Link points at a missing term.'))
  }

  issues.sort((a, b) => a.table.localeCompare(b.table) || a.id - b.id || a.code.localeCompare(b.code))
  return { ok: issues.length === 0, issues }
}
