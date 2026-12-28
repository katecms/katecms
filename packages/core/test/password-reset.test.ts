import BetterSqlite from 'better-sqlite3'
import { afterEach, describe, expect, it } from 'vitest'
import {
  createPasswordResetToken,
  createSqliteDb,
  createUser,
  deleteExpiredPasswordResets,
  findPasswordResetByHash,
  hashPassword,
  hashPasswordResetToken,
  migrateSqlite,
  replacePasswordReset,
} from '../src'

const opened: Array<{ close: () => Promise<void> }> = []

afterEach(async () => {
  while (opened.length) {
    await opened.pop()?.close()
  }
})

async function openDb() {
  const sqlite = new BetterSqlite(':memory:')
  await migrateSqlite({ database: sqlite })
  const db = createSqliteDb({ database: sqlite })
  opened.push({
    async close() {
      await db.destroy()
      sqlite.close()
    },
  })
  return db
}

describe('password reset tokens', () => {
  it('hashes the emailed token and stores only the digest', async () => {
    const { token, tokenHash } = createPasswordResetToken()
    expect(tokenHash).toBe(hashPasswordResetToken(token))
    expect(tokenHash).not.toBe(token)
    expect(tokenHash).toHaveLength(64)
  })

  it('keeps one live token per user and drops expired rows', async () => {
    const db = await openDb()
    const user = await createUser(db, {
      email: 'ada@example.com',
      password_hash: await hashPassword('secret-pass'),
      role: 'owner',
    })
    const first = createPasswordResetToken()
    const second = createPasswordResetToken()
    await replacePasswordReset(db, {
      user_id: user.id,
      token_hash: first.tokenHash,
      expires_at: new Date(Date.now() + 60_000),
    })
    await replacePasswordReset(db, {
      user_id: user.id,
      token_hash: second.tokenHash,
      expires_at: new Date(Date.now() + 60_000),
    })
    expect(await findPasswordResetByHash(db, first.tokenHash)).toBeUndefined()
    expect(await findPasswordResetByHash(db, second.tokenHash)).toMatchObject({
      user_id: user.id,
      token_hash: second.tokenHash,
    })

    await replacePasswordReset(db, {
      user_id: user.id,
      token_hash: first.tokenHash,
      expires_at: new Date(Date.now() - 1000),
    })
    await deleteExpiredPasswordResets(db)
    expect(await findPasswordResetByHash(db, first.tokenHash)).toBeUndefined()
  })
})
