import { buildPublicUrl, isUnsafeStorageKey } from './interface'
import type { MediaStorage } from './interface'

export interface CdnMediaOptions {
  /** Absolute http(s) origin. Bytes stay on the storage driver. */
  baseUrl: string
}

export function cdnBase(baseUrl: string): string {
  return baseUrl.trim().replace(/\/+$/, '')
}

/**
 * Publish files from `baseUrl` while put/get/delete stay on `storage`.
 * The CDN is expected to fetch the object from the driver; this does not upload to the CDN.
 */
export function withCdn(storage: MediaStorage, options: CdnMediaOptions): MediaStorage {
  const base = cdnBase(options.baseUrl)
  return {
    put: (key, data) => storage.put(key, data),
    get: key => storage.get(key),
    delete: key => storage.delete(key),
    exists: key => storage.exists(key),
    publicUrl(key) {
      if (isUnsafeStorageKey(key)) {
        throw new Error(`Refusing to access an unsafe storage key: ${key}`)
      }
      return buildPublicUrl(key, base)
    },
  }
}
