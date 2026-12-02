import { createError, defineEventHandler, getRequestURL, setHeader } from 'h3'
import { getMediaConfig, getMediaStorage } from '../../utils/media'
import { uploadResponseHeaders } from '../../utils/upload-headers'

/** Serve local uploads. S3 objects are addressed by their public URL, not this route. */
export default defineEventHandler(async (event) => {
  if (getMediaConfig().driver !== 'local') {
    throw createError({ statusCode: 404, statusMessage: 'File not found.' })
  }
  const pathname = getRequestURL(event).pathname
  const prefix = '/uploads/'
  if (!pathname.startsWith(prefix)) {
    throw createError({ statusCode: 404, statusMessage: 'File not found.' })
  }

  const key = decodeURIComponent(pathname.slice(prefix.length))
  const storage = getMediaStorage()
  let data: Buffer
  try {
    if (!key || !(await storage.exists(key))) {
      throw createError({ statusCode: 404, statusMessage: 'File not found.' })
    }
    data = await storage.get(key)
  }
  catch (error) {
    if (error && typeof error === 'object' && 'statusCode' in error) {
      throw error
    }
    throw createError({ statusCode: 404, statusMessage: 'File not found.' })
  }

  for (const [name, value] of Object.entries(uploadResponseHeaders(key))) {
    setHeader(event, name, value)
  }
  return data
})
