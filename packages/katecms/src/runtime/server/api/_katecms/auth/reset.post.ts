import { createError, defineEventHandler, readBody } from 'h3'
import {
  deletePasswordResetsForUser,
  findPasswordResetByHash,
  findUserById,
  hashPassword,
  hashPasswordResetToken,
  toSafeUser,
  updateUser,
  validatePassword,
} from '@katecms/core'
import type { SafeUser } from '@katecms/core'
import { getDb } from '../../../utils/db'
import { rethrowDatabaseError } from '../../../utils/database-error'
import { setUserSession } from '../../../utils/session'
import {
  assertAuthAttemptAllowed,
  getAuthAttemptKeys,
  recordAuthAttemptFailure,
  recordAuthAttemptSuccess,
  throwTooManyAttempts,
} from '../../../utils/auth-rate-limit'

interface ResetBody {
  token?: unknown
  password?: unknown
  passwordConfirm?: unknown
}

function invalidToken(): never {
  throw createError({
    statusCode: 422,
    statusMessage: 'Unprocessable Entity',
    message: 'This reset link is invalid or has expired.',
  })
}

/**
 * Finish a password reset.
 *
 * The token is single-use. A successful change bumps `session_version`, so
 * older cookies stop working, then opens a new session.
 */
export default defineEventHandler(async (event): Promise<{ user: SafeUser }> => {
  const body = await readBody<ResetBody>(event)
  const token = typeof body?.token === 'string' ? body.token.trim() : ''
  const password = typeof body?.password === 'string' ? body.password : ''
  const passwordConfirm = typeof body?.passwordConfirm === 'string' ? body.passwordConfirm : ''

  const attemptKeys = getAuthAttemptKeys(event, 'reset', token.slice(0, 16))
  assertAuthAttemptAllowed(event, attemptKeys)

  const fail = (message: string): never => {
    const { retryAfterMs } = recordAuthAttemptFailure(attemptKeys)
    if (retryAfterMs > 0) {
      throwTooManyAttempts(event, retryAfterMs)
    }
    throw createError({
      statusCode: 422,
      statusMessage: 'Unprocessable Entity',
      message,
    })
  }

  if (!token) {
    fail('This reset link is invalid or has expired.')
  }
  const passwordCheck = validatePassword(password)
  if (!passwordCheck.ok) {
    fail(passwordCheck.error)
  }
  if (password !== passwordConfirm) {
    fail('Passwords do not match.')
  }

  const db = getDb()
  try {
    const row = await findPasswordResetByHash(db, hashPasswordResetToken(token))
    const expiresAt = row?.expires_at instanceof Date
      ? row.expires_at.getTime()
      : Date.parse(String(row?.expires_at ?? ''))
    if (!row || !Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
      if (row) {
        await deletePasswordResetsForUser(db, row.user_id)
      }
      const { retryAfterMs } = recordAuthAttemptFailure(attemptKeys)
      if (retryAfterMs > 0) {
        throwTooManyAttempts(event, retryAfterMs)
      }
      invalidToken()
    }

    const user = await findUserById(db, row.user_id)
    if (!user || user.status === 'banned') {
      await deletePasswordResetsForUser(db, row.user_id)
      invalidToken()
    }

    const updated = await updateUser(db, user.id, {
      password_hash: await hashPassword(password),
    })
    await deletePasswordResetsForUser(db, user.id)
    if (!updated) {
      invalidToken()
    }

    recordAuthAttemptSuccess(attemptKeys)
    await setUserSession(event, updated.id, updated.session_version)
    return { user: toSafeUser(updated) }
  }
  catch (error) {
    if (error && typeof error === 'object' && 'statusCode' in error) {
      throw error
    }
    rethrowDatabaseError(error)
  }
})
