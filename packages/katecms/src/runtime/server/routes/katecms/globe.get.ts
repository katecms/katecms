import { createReadStream, existsSync } from 'node:fs'
import { createError, defineEventHandler, sendStream, setHeader } from 'h3'
import { useRuntimeConfig } from '#imports'

export default defineEventHandler((event) => {
  const file = useRuntimeConfig().katecms?.globeFile
  if (!file || !existsSync(file)) {
    throw createError({ statusCode: 404, statusMessage: 'Icon not found.' })
  }
  setHeader(event, 'content-type', 'image/svg+xml')
  setHeader(event, 'cache-control', 'public, max-age=31536000, immutable')
  return sendStream(event, createReadStream(file))
})
