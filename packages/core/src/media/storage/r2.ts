import { isUnsafeStorageKey } from './interface'
import type { MediaStorage } from './interface'
import { r2ApiEndpoint } from './r2-url'
import { createS3MediaStorage } from './s3'
import type { S3ObjectApi } from './s3'

export interface R2MediaStorageOptions {
  accountId: string
  bucket: string
  accessKeyId: string
  secretAccessKey: string
  /** Public bucket origin (r2.dev or a custom domain). The API host is not public. */
  publicUrl?: string
}

/**
 * Cloudflare R2. Same object operations as S3, aimed at the account API endpoint.
 * Region is `auto`. A browser URL comes from `publicUrl` or from the CDN wrapper.
 */
export function createR2MediaStorage(
  options: R2MediaStorageOptions & { api?: S3ObjectApi },
): MediaStorage {
  const publicUrl = options.publicUrl?.trim().replace(/\/+$/, '')
  const storage = createS3MediaStorage({
    bucket: options.bucket,
    region: 'auto',
    endpoint: r2ApiEndpoint(options.accountId),
    forcePathStyle: false,
    accessKeyId: options.accessKeyId,
    secretAccessKey: options.secretAccessKey,
    publicUrl,
    api: options.api,
  })
  if (publicUrl) {
    return storage
  }
  return {
    put: (key, data) => storage.put(key, data),
    get: key => storage.get(key),
    delete: key => storage.delete(key),
    exists: key => storage.exists(key),
    publicUrl(key) {
      if (isUnsafeStorageKey(key)) {
        throw new Error(`Refusing to access an unsafe storage key: ${key}`)
      }
      throw new Error('[KateCMS] R2 storage has no public URL. Set r2.publicUrl or media.cdn.baseUrl.')
    },
  }
}
