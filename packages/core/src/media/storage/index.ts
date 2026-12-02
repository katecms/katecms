import { withCdn } from './cdn'
import type { CdnMediaOptions } from './cdn'
import { createLocalMediaStorage } from './local'
import { createR2MediaStorage } from './r2'
import type { R2MediaStorageOptions } from './r2'
import { createS3MediaStorage } from './s3'
import type { S3MediaStorageOptions } from './s3'
import type { MediaStorage } from './interface'

export type { MediaStorage } from './interface'
export { buildPublicUrl, isUnsafeStorageKey } from './interface'
export type { CdnMediaOptions } from './cdn'
export { cdnBase, withCdn } from './cdn'
export type { CreateLocalMediaStorageOptions } from './local'
export { createLocalMediaStorage } from './local'
export type { R2MediaStorageOptions } from './r2'
export { createR2MediaStorage } from './r2'
export { r2ApiEndpoint } from './r2-url'
export type { S3MediaStorageOptions, S3ObjectApi } from './s3'
export { createS3MediaStorage } from './s3'
export type { S3PublicUrlInput } from './s3-url'
export { s3PublicBase } from './s3-url'

/** Implemented drivers. Any other name stays on `local` at config resolve time. */
export type MediaStorageDriver = 'local' | 's3' | 'r2'

export interface CreateMediaStorageOptions {
  driver?: MediaStorageDriver
  dir: string
  publicPrefix: string
  s3?: S3MediaStorageOptions
  r2?: R2MediaStorageOptions
  /** When set, replaces `publicUrl` only. Bytes stay on `driver`. */
  cdn?: CdnMediaOptions
}

/**
 * Build the storage implementation for a resolved media config.
 * Call sites keep using this function when another driver is added.
 */
export function createMediaStorage(options: CreateMediaStorageOptions): MediaStorage {
  const driver = options.driver ?? 'local'
  let storage: MediaStorage
  switch (driver) {
    case 'local':
      storage = createLocalMediaStorage({
        dir: options.dir,
        publicPrefix: options.publicPrefix,
      })
      break
    case 's3': {
      if (!options.s3) {
        throw new Error('[KateCMS] Media storage driver "s3" needs bucket settings.')
      }
      storage = createS3MediaStorage(options.s3)
      break
    }
    case 'r2': {
      if (!options.r2) {
        throw new Error('[KateCMS] Media storage driver "r2" needs bucket settings.')
      }
      storage = createR2MediaStorage(options.r2)
      break
    }
    default:
      throw new Error(`[KateCMS] Media storage driver "${driver}" is not implemented.`)
  }
  if (options.cdn?.baseUrl) {
    return withCdn(storage, options.cdn)
  }
  return storage
}
