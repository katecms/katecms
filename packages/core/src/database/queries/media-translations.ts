import type { Kysely, Selectable } from 'kysely'
import type { Database, MediaTranslationsTable } from '../client'

export type MediaTranslation = Selectable<MediaTranslationsTable>

export async function findMediaTranslation(
  db: Kysely<Database>,
  mediaId: number,
  locale: string,
): Promise<MediaTranslation | undefined> {
  const code = locale.trim()
  if (!Number.isInteger(mediaId) || mediaId <= 0 || !code) {
    return undefined
  }
  return db
    .selectFrom('media_translations')
    .selectAll()
    .where('media_id', '=', mediaId)
    .where('locale', '=', code)
    .executeTakeFirst()
}

export async function listMediaTranslations(
  db: Kysely<Database>,
  mediaId: number,
): Promise<MediaTranslation[]> {
  if (!Number.isInteger(mediaId) || mediaId <= 0) {
    return []
  }
  return db
    .selectFrom('media_translations')
    .selectAll()
    .where('media_id', '=', mediaId)
    .orderBy('locale', 'asc')
    .execute()
}

export async function setMediaTranslation(
  db: Kysely<Database>,
  values: {
    mediaId: number
    locale: string
    alt?: string | null
    caption?: string | null
  },
): Promise<MediaTranslation> {
  const locale = values.locale.trim()
  if (!Number.isInteger(values.mediaId) || values.mediaId <= 0 || !locale) {
    throw new Error('[KateCMS] media translation requires a media id and locale.')
  }
  const alt = values.alt === undefined ? null : values.alt
  const caption = values.caption === undefined ? null : values.caption
  return db
    .insertInto('media_translations')
    .values({
      media_id: values.mediaId,
      locale,
      alt,
      caption,
    })
    .onConflict(oc => oc
      .columns(['media_id', 'locale'])
      .doUpdateSet({
        ...(values.alt !== undefined ? { alt: values.alt } : {}),
        ...(values.caption !== undefined ? { caption: values.caption } : {}),
      }),
    )
    .returningAll()
    .executeTakeFirstOrThrow()
}

/** Prefer the requested locale, then the default-locale snapshot on the file. */
export function mediaTextForLocale(
  file: { alt: string | null, caption: string | null },
  translation: MediaTranslation | undefined,
  fallback: MediaTranslation | undefined,
): { alt: string | null, caption: string | null } {
  const alt = translation?.alt?.trim()
    || fallback?.alt?.trim()
    || file.alt
  const caption = translation?.caption?.trim()
    || fallback?.caption?.trim()
    || file.caption
  return {
    alt: alt || null,
    caption: caption || null,
  }
}
