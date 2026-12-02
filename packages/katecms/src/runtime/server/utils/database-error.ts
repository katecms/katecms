import { createError } from 'h3'
import { describeDatabaseError } from './database-error-message'

export { describeDatabaseError }

/** Replace a connection failure with HTTP 503. Other errors are rethrown unchanged. */
export function rethrowDatabaseError(error: unknown): never {
  const message = describeDatabaseError(error)
  if (!message) {
    throw error
  }
  throw createError({
    statusCode: 503,
    statusMessage: 'Service Unavailable',
    message,
  })
}
