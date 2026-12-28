import { createError, defineEventHandler, getRequestURL, readBody } from 'h3'
import { useRuntimeConfig } from '#imports'
import {
  PASSWORD_RESET_TTL_MS,
  createPasswordResetToken,
  findUserByEmail,
  replacePasswordReset,
  validateEmail,
  deleteExpiredPasswordResets,
} from '@katecms/core'
import { getDb } from '../../../utils/db'
import { rethrowDatabaseError } from '../../../utils/database-error'
import { mailSendingEnabled, sendCmsMail } from '../../../utils/mail'
import {
  assertAuthAttemptAllowed,
  getAuthAttemptKeys,
  recordAuthAttemptFailure,
} from '../../../utils/auth-rate-limit'

interface ForgotBody {
  email?: unknown
}

const GENERIC_OK = {
  ok: true as const,
  message: 'If that email is registered, a reset link is on its way.',
}

function resetPath(): string {
  const config = useRuntimeConfig().public.katecms
  const adminPath = (config?.adminPath || 'admin').replace(/^\/+|\/+$/g, '')
  return `/${adminPath}/reset`
}

/**
 * Start a password reset.
 *
 * The response is the same whether the email exists, is banned, or is unknown.
 * A new request replaces any earlier token for that account.
 */
export default defineEventHandler(async (event): Promise<{
  ok: true
  message: string
}> => {
  const body = await readBody<ForgotBody>(event)
  const email = typeof body?.email === 'string' ? body.email.trim() : ''
  const emailCheck = validateEmail(email)
  if (!emailCheck.ok) {
    throw createError({
      statusCode: 422,
      statusMessage: 'Unprocessable Entity',
      message: emailCheck.error,
    })
  }

  const attemptKeys = getAuthAttemptKeys(event, 'forgot', email)
  assertAuthAttemptAllowed(event, attemptKeys)

  const db = getDb()
  try {
    await deleteExpiredPasswordResets(db)
    const user = await findUserByEmail(db, email)
    // Count every request so this endpoint cannot be used to flood a mailbox.
    recordAuthAttemptFailure(attemptKeys)
    if (!user || user.status === 'banned') {
      return GENERIC_OK
    }

    const { token, tokenHash } = createPasswordResetToken()
    await replacePasswordReset(db, {
      user_id: user.id,
      token_hash: tokenHash,
      expires_at: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
    })

    const resetUrl = `${getRequestURL(event).origin}${resetPath()}?token=${encodeURIComponent(token)}`
    const development = process.env.NODE_ENV !== 'production'
    if (development) {
      console.warn(`[KateCMS] Password reset link for ${user.email}: ${resetUrl}`)
    }

    if (mailSendingEnabled()) {
      try {
        await sendCmsMail({
          to: user.email,
          subject: 'Reset your KateCMS password',
          text: [
            'A password reset was requested for this KateCMS account.',
            '',
            `Open this link to choose a new password: ${resetUrl}`,
            '',
            'The link expires in one hour. If you did not ask for this, you can ignore the message.',
          ].join('\n'),
        })
      }
      catch (error) {
        const detail = error instanceof Error ? error.message : 'Could not send the reset email.'
        console.error(`[KateCMS] ${detail}`)
      }
    }
    else if (!development) {
      console.error('[KateCMS] Password reset mail is not configured. Set katecms.mail or SMTP_HOST and MAIL_FROM.')
    }

    return GENERIC_OK
  }
  catch (error) {
    rethrowDatabaseError(error)
  }
})
