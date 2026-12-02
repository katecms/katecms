import { access, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, resolve, sep } from 'node:path'
import { buildPublicUrl } from './interface'
import type { MediaStorage } from './interface'

export interface CreateLocalMediaStorageOptions {
  /** Absolute directory where files are written. */
  dir: string
  /** Public URL prefix, e.g. `/uploads`. Required — core does not pick a default. */
  publicPrefix: string
}

function isUnsafeKey(key: string): boolean {
  const normalized = key.replace(/\\/g, '/')
  if (!normalized || normalized.includes('\0')) {
    return true
  }
  if (normalized.startsWith('/') || /^[a-z]:/i.test(normalized)) {
    return true
  }
  return normalized.split('/').some(segment => segment === '..' || segment === '')
}

/**
 * Local filesystem storage. Keys are confined to `dir`; path traversal is refused.
 * File bytes stay here. The `media` table stores the key and metadata, not the bytes.
 */
export function createLocalMediaStorage(options: CreateLocalMediaStorageOptions): MediaStorage {
  const baseDir = resolve(options.dir)
  const publicPrefix = options.publicPrefix

  function resolvePath(key: string): string {
    if (isUnsafeKey(key)) {
      throw new Error(`Refusing to access path outside the storage directory: ${key}`)
    }
    const full = resolve(baseDir, key)
    if (full !== baseDir && !full.startsWith(baseDir + sep)) {
      throw new Error(`Refusing to access path outside the storage directory: ${key}`)
    }
    return full
  }

  return {
    async put(key, data) {
      const path = resolvePath(key)
      await mkdir(dirname(path), { recursive: true })
      await writeFile(path, data)
    },

    async get(key) {
      return readFile(resolvePath(key))
    },

    async delete(key) {
      await rm(resolvePath(key), { force: true })
    },

    async exists(key) {
      try {
        await access(resolvePath(key))
        return true
      }
      catch {
        return false
      }
    },

    publicUrl(key) {
      return buildPublicUrl(key, publicPrefix)
    },
  }
}
