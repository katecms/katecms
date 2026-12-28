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

/** Kysely client for the forms addon. Uses the same database as KateCMS. */
export function getFormDb(): ReturnType<typeof getDb> {
  return getDb()
}

export function maxFileBytes(): number {
  const configured = Number(useRuntimeConfig().katecmsFormBuilder?.maxFileBytes)
  if (Number.isFinite(configured) && configured > 0) {
    return configured
  }
  return 10 * 1024 * 1024
}
