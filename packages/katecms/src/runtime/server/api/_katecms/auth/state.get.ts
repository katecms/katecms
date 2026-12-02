import { defineEventHandler } from 'h3'
import { hasAnyUser, type AuthState } from '@katecms/core'
import { rethrowDatabaseError } from '../../../utils/database-error'
import { getDb } from '../../../utils/db'
import { getCurrentUser } from '../../../utils/session'

/**
 * Combined auth snapshot for the route guard:
 * - hasUsers drives the first-run flow (no users -> /admin/register, else /admin/login);
 * - user drives the authenticated redirects (keep logged-in users out of the
 *   auth pages).
 * A database outage is 503, not an empty user table.
 */
export default defineEventHandler(async (event): Promise<AuthState> => {
  try {
    const hasUsers = await hasAnyUser(getDb())
    const user = await getCurrentUser(event)
    return {
      user,
      hasUsers,
    }
  }
  catch (error) {
    rethrowDatabaseError(error)
  }
})
