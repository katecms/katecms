import { defineNitroPlugin } from 'nitropack/runtime'
import { describeDatabaseError } from '../utils/database-error-message'

/** Turn a raw driver failure into a short English message before Nitro prints it. */
export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('error', (error) => {
    const message = describeDatabaseError(error)
    if (!message) {
      return
    }
    const httpError = error as { message: string, statusCode?: number, statusMessage?: string }
    httpError.message = message
    httpError.statusCode = 503
    httpError.statusMessage = message
  })
})
