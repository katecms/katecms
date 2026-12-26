import { defineNitroPlugin } from 'nitropack/runtime'
import { ensureFormTables } from '../utils/schema'
import { isD1Driver } from '../utils/db'

export default defineNitroPlugin(async (nitroApp) => {
  if (isD1Driver()) {
    let pending: Promise<void> | undefined
    nitroApp.hooks.hook('request', () => {
      pending ??= ensureFormTables()
      return pending
    })
    return
  }
  await ensureFormTables()
})
