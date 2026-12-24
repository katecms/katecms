import { defineEventHandler, readBody } from 'h3'
import { useRuntimeConfig } from '#imports'
import { getDb } from '../../utils/db'
import { requireUser } from '../../utils/session'
import { requirePermission } from '../../utils/permissions'
import { fail, getCollections } from '../../utils/collections'
import { assignHomepageTranslations, readHomepageValue, saveHomepage } from '../../utils/homepage'
import { editorLocaleFromRequest, getLocalesConfig } from '../../utils/locale'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const roles = useRuntimeConfig().katecms?.roles ?? {}
  requirePermission(user, 'options', 'update', roles)

  const body = await readBody(event)
  const choice = readHomepageValue(body)
  const clearing = body && typeof body === 'object'
    && (body as { collection?: unknown }).collection == null
    && (body as { id?: unknown }).id == null

  if (!clearing && !choice) {
    fail(400, 'Choose a collection and an entry, or clear the homepage.')
  }

  const locale = editorLocaleFromRequest(event)
  const defaultLocale = getLocalesConfig().default
  const collections = getCollections()

  try {
    await saveHomepage(getDb(), collections, clearing ? null : choice, locale, defaultLocale)
    if (!clearing && choice) {
      await assignHomepageTranslations(getDb(), collections, choice, defaultLocale)
    }
  }
  catch (error) {
    const message = error instanceof Error ? error.message : 'Could not save the homepage.'
    fail(422, message)
  }

  return { ok: true }
})
