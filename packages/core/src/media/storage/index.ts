import { createLocalMediaStorage } from './local'
import { createS3MediaStorage } from './s3'
import type { S3MediaStorageOptions } from './s3'
import type { MediaStorage } from './interface'

export type { MediaStorage } from './interface'
export { buildPublicUrl, isUnsafeStorageKey } from './interface'
export type { CreateLocalMediaStorageOptions } from './local'
export { createLocalMediaStorage } from './local'
export type { S3MediaStorageOptions, S3ObjectApi } from './s3'
export { createS3MediaStorage } from './s3'
export type { S3PublicUrlInput } from './s3-url'
export { s3PublicBase } from './s3-url'

/** Implemented drivers. `r2` is not a driver yet. */
export type MediaStorageDriver = 'local' | 's3'

export interface CreateMediaStorageOptions {
  driver?: MediaStorageDriver
  dir: string
  publicPrefix: string
  s3?: S3MediaStorageOptions
}

/**
 * Build the storage implementation for a resolved media config.
 * Call sites keep using this function when another driver is added.
 */
export function createMediaStorage(options: CreateMediaStorageOptions): MediaStorage {
  const driver = options.driver ?? 'local'
  switch (driver) {
    case 'local':
      return createLocalMediaStorage({
        dir: options.dir,
        publicPrefix: options.publicPrefix,
      })
    case 's3': {
      if (!options.s3) {
        throw new Error('[KateCMS] Media storage driver "s3" needs bucket settings.')
      }
      return createS3MediaStorage(options.s3)
    }
    default:
      throw new Error(`[KateCMS] Media storage driver "${driver}" is not implemented.`)
  }
}
