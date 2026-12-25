import { createError, defineEventHandler, getRouterParam, readBody } from 'h3'
import { useRuntimeConfig } from '#imports'
import {
  findMediaById,
  findMediaTranslation,
  isMultilingualLocales,
  setMediaTranslation,
  updateMedia,
} from '@katecms/core'
import type { MediaItem } from '@katecms/core'
import { getDb } from '../../../utils/db'
import { parseMediaId, toClientMediaRow } from '../../../utils/media'
import { requirePermission } from '../../../utils/permissions'
import { requireUser } from '../../../utils/session'
import { editorLocaleFromRequest, getLocalesConfig } from '../../../utils/locale'

interface UpdateBody {
  alt?: unknown
  caption?: unknown
}

function readText(value: unknown): string | null | undefined {
  if (value === undefined) {
    return undefined
  }
  if (value === null) {
    return null
  }
  if (typeof value !== 'string') {
    return undefined
  }
  const trimmed = value.trim()
  return trimmed.length ? trimmed : null
}

/** Update editable media metadata (`alt`, `caption`) for the content language. */
export default defineEventHandler(async (event): Promise<{ media: MediaItem }> => {
  const actor = await requireUser(event)
  requirePermission(actor, 'media', 'update', useRuntimeConfig().katecms?.roles ?? {})

  const id = parseMediaId(getRouterParam(event, 'id'))
  const body = await readBody<UpdateBody>(event)
  const patch: { alt?: string | null, caption?: string | null } = {}
  const alt = readText(body?.alt)
  const caption = readText(body?.caption)
  if (alt !== undefined) {
    patch.alt = alt
  }
  if (caption !== undefined) {
    patch.caption = caption
  }

  const db = getDb()
  const locale = editorLocaleFromRequest(event)
  const locales = getLocalesConfig()
  if (Object.keys(patch).length > 0) {
    const current = await findMediaById(db, id)
    if (!current) {
      throw createError({ statusCode: 404, statusMessage: 'File not found.' })
    }
    const existing = await findMediaTranslation(db, id, locale)
    await setMediaTranslation(db, {
      mediaId: id,
      locale,
      alt: patch.alt !== undefined ? patch.alt : (existing?.alt ?? current.alt),
      caption: patch.caption !== undefined ? patch.caption : (existing?.caption ?? current.caption),
    })
    if (!isMultilingualLocales(locales) || locale === locales.default) {
      await updateMedia(db, id, patch)
    }
    const updated = await findMediaById(db, id)
    if (!updated) {
      throw createError({ statusCode: 404, statusMessage: 'File not found.' })
    }
    const media = await toClientMediaRow(updated)
    const translation = await findMediaTranslation(db, id, locale)
    const own = translation
      ?? ((!isMultilingualLocales(locales) || locale === locales.default) ? updated : undefined)
    return {
      media: {
        ...media,
        alt: own?.alt ?? null,
        caption: own?.caption ?? null,
      },
    }
  }

  const row = await findMediaById(db, id)
  if (!row) {
    throw createError({ statusCode: 404, statusMessage: 'File not found.' })
  }
  return { media: await toClientMediaRow(row) }
})
