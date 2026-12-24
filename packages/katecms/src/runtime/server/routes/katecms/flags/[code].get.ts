import { createReadStream, existsSync } from 'node:fs'
import { join } from 'node:path'
import { createError, defineEventHandler, getRouterParam, sendStream, setHeader } from 'h3'
import { useRuntimeConfig } from '#imports'

export default defineEventHandler((event) => {
  const raw = (getRouterParam(event, 'code') ?? '').trim().toLowerCase().replace(/\.png$/, '')
  if (!/^[a-z]{2}$/.test(raw)) {
    throw createError({ statusCode: 404, statusMessage: 'Flag not found.' })
  }
  const dir = useRuntimeConfig().katecms?.flagsDir
  if (!dir) {
    throw createError({ statusCode: 404, statusMessage: 'Flag not found.' })
  }
  const file = join(dir, `${raw}.png`)
  if (!existsSync(file)) {
    throw createError({ statusCode: 404, statusMessage: 'Flag not found.' })
  }
  setHeader(event, 'content-type', 'image/png')
  setHeader(event, 'cache-control', 'public, max-age=31536000, immutable')
  return sendStream(event, createReadStream(file))
})
