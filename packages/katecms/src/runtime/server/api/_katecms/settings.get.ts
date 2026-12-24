import { defineEventHandler } from 'h3'
import { useRuntimeConfig } from '#imports'
import { can } from '@katecms/core'
import { getDb } from '../../utils/db'
import { requireUser } from '../../utils/session'
import { getCollections } from '../../utils/collections'
import { editorLocaleFromRequest, getLocalesConfig } from '../../utils/locale'
import {
  listHomepageEntries,
  loadHomepage,
  publicCollectionChoices,
} from '../../utils/homepage'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const roles = useRuntimeConfig().katecms?.roles ?? {}
  if (!can(user, 'options', 'read', { roles })) {
    return {
      canRead: false,
      canUpdate: false,
      groups: [],
      homepage: null,
    }
  }
  const db = getDb()
  const locales = getLocalesConfig()
  const locale = editorLocaleFromRequest(event)
  const choices = publicCollectionChoices(getCollections())
  const [homepage, groups] = await Promise.all([
    loadHomepage(db, locale, locales.default),
    Promise.all(choices.map(async choice => ({
      slug: choice.slug,
      label: choice.label,
      entries: await listHomepageEntries(db, choice.slug, locale),
    }))),
  ])

  return {
    canRead: true,
    canUpdate: can(user, 'options', 'update', { roles }),
    groups,
    homepage,
  }
})
