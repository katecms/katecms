import { createLocalMediaStorage } from './local'
import type { MediaStorage } from './interface'

export type { MediaStorage } from './interface'
export { buildPublicUrl } from './interface'
export type { CreateLocalMediaStorageOptions } from './local'
export { createLocalMediaStorage } from './local'

/** Implemented drivers. `s3` and `r2` are named here so config can select them later. */
export type MediaStorageDriver = 'local'

export interface CreateMediaStorageOptions {
  driver?: MediaStorageDriver
  dir: string
  publicPrefix: string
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
    default:
      throw new Error(`[KateCMS] Media storage driver "${driver}" is not implemented.`)
  }
}
