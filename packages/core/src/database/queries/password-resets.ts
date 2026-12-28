import type { Insertable, Kysely, Selectable } from 'kysely'
import type { Database, PasswordResetsTable } from '../client'

export type PasswordReset = Selectable<PasswordResetsTable>
export type NewPasswordReset = Insertable<PasswordResetsTable>

export async function findPasswordResetByHash(
  db: Kysely<Database>,
  tokenHash: string,
): Promise<PasswordReset | undefined> {
  const hash = tokenHash.trim()
  if (!hash) {
    return undefined
  }
  return db
    .selectFrom('password_resets')
    .selectAll()
    .where('token_hash', '=', hash)
    .executeTakeFirst()
}

export async function deletePasswordResetsForUser(
  db: Kysely<Database>,
  userId: number,
): Promise<void> {
  await db
    .deleteFrom('password_resets')
    .where('user_id', '=', userId)
    .execute()
}

export async function deleteExpiredPasswordResets(
  db: Kysely<Database>,
  now = new Date(),
): Promise<void> {
  await db
    .deleteFrom('password_resets')
    .where('expires_at', '<=', now)
    .execute()
}

/** Keep one live token per account. Older links stop working. */
export async function replacePasswordReset(
  db: Kysely<Database>,
  values: NewPasswordReset,
): Promise<PasswordReset> {
  await deletePasswordResetsForUser(db, values.user_id)
  return db
    .insertInto('password_resets')
    .values(values)
    .returningAll()
    .executeTakeFirstOrThrow()
}
