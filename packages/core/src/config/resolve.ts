import type { KateCmsConfig, ResolvedKateCmsConfig } from './types'
import { mergeKateCmsConfig } from './merge'
import { resolveDatabaseConfig } from './resolve-database'
import { resolveMediaConfig } from './resolve-media'
import { resolveRoles } from './resolve-roles'
import { resolveMailConfig } from './resolve-mail'
import { resolveAdminLocale, resolveLocalesConfig } from './locales'

/** Merge user CMS config with defaults, then resolve roles, media, and database. */
export function resolveKateCmsConfig(config: KateCmsConfig = {}): ResolvedKateCmsConfig {
  const merged = mergeKateCmsConfig(config)
  const roles = resolveRoles(merged.roles)
  const media = resolveMediaConfig(merged.media)
  const database = resolveDatabaseConfig(merged.database)
  const mail = resolveMailConfig(merged.mail)
  const adminLocale = resolveAdminLocale(merged.adminLocale)
  const locales = resolveLocalesConfig(merged.locales)

  return {
    adminPath: merged.adminPath,
    loginPath: merged.loginPath,
    registerPath: merged.registerPath,
    registration: merged.registration,
    adminLocale: adminLocale.adminLocale,
    locales: locales.locales,
    collections: merged.collections,
    dictionaries: merged.dictionaries,
    options: merged.options,
    blocks: merged.blocks,
    database: database.database,
    media: media.media,
    roles: roles.roles,
    mail: mail.mail,
    warnings: [
      ...roles.warnings,
      ...media.warnings,
      ...database.warnings,
      ...mail.warnings,
      ...adminLocale.warnings,
      ...locales.warnings,
    ],
  }
}
