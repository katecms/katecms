import { createError, defineEventHandler, getQuery, getRouterParam } from 'h3'
import { useRuntimeConfig } from '#imports'
import { findMediaById, findMediaTranslation, isMultilingualLocales, mediaTextForLocale } from '@katecms/core'
import type { MediaItem } from '@katecms/core'
import { getDb } from '../../../utils/db'
import { parseMediaId, toClientMediaRow } from '../../../utils/media'
import { requirePermission } from '../../../utils/permissions'
import { requireUser } from '../../../utils/session'
import { editorLocaleFromRequest, getLocalesConfig } from '../../../utils/locale'

/**
 * Fetch a single media library entry by id.
 * Used to restore `returnFormat: 'id'` previews and to poll `variants_status`.
 */
export default defineEventHandler(async (event): Promise<{ media: MediaItem }> => {
  const actor = await requireUser(event)
  requirePermission(actor, 'media', 'read', useRuntimeConfig().katecms?.roles ?? {})

  const id = parseMediaId(getRouterParam(event, 'id'))
  const db = getDb()
  const row = await findMediaById(db, id)
  if (!row) {
    throw createError({ statusCode: 404, statusMessage: 'File not found.' })
  }

  const media = await toClientMediaRow(row)
  const locale = editorLocaleFromRequest(event)
  const locales = getLocalesConfig()
  const translation = await findMediaTranslation(db, id, locale)
  const exact = getQuery(event).exact === '1'
  if (exact) {
    const own = translation
      ?? ((!isMultilingualLocales(locales) || locale === locales.default) ? row : undefined)
    return {
      media: {
        ...media,
        alt: own?.alt ?? null,
        caption: own?.caption ?? null,
      },
    }
  }
  const fallback = await findMediaTranslation(db, id, locales.default)
  const text = mediaTextForLocale(row, translation, fallback)
  return { media: { ...media, alt: text.alt, caption: text.caption } }
})
