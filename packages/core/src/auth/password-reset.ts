import { createHash, randomBytes } from 'node:crypto'

/** How long a password reset link stays valid. */
export const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000

export interface PasswordResetToken {
  token: string
  tokenHash: string
}

/** SHA-256 hex digest stored in `password_resets.token_hash`. */
export function hashPasswordResetToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

/** Unguessable reset token and the hash kept in the database. */
export function createPasswordResetToken(): PasswordResetToken {
  const token = randomBytes(32).toString('base64url')
  return { token, tokenHash: hashPasswordResetToken(token) }
}
