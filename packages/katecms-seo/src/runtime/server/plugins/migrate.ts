import { defineNitroPlugin } from 'nitropack/runtime'
import { ensureSeoTable } from '../utils/documents'
import { isD1Driver } from '../utils/db'

export default defineNitroPlugin(async (nitroApp) => {
  if (isD1Driver()) {
    let pending: Promise<void> | undefined
    nitroApp.hooks.hook('request', () => {
      pending ??= ensureSeoTable()
      return pending
    })
    return
  }
  await ensureSeoTable()
})
