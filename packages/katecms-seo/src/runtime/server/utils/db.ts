import { useRuntimeConfig } from '#imports'
import { getDb } from 'katecms/server'

export function isPostgresDriver(): boolean {
  const driver = useRuntimeConfig().katecms?.database?.driver
  return typeof driver === 'string' && driver.trim() === 'postgres'
}

export function isD1Driver(): boolean {
  const driver = useRuntimeConfig().katecms?.database?.driver
  return typeof driver === 'string' && driver.trim() === 'd1'
}

/** Kysely client for the SEO addon. Uses the same database as KateCMS. */
export function getSeoDb(): ReturnType<typeof getDb> {
  return getDb()
}
