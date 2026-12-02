import type { Buffer } from 'node:buffer'

export interface MediaStorage {
  /** Persist binary data under `key` (e.g. `my-photo.png`). */
  put(key: string, data: Buffer | Uint8Array): Promise<void>
  /** Read the raw bytes stored at `key`. Rejects if the object is missing. */
  get(key: string): Promise<Buffer>
  /** Remove the object at `key`. Does not throw if it is already gone. */
  delete(key: string): Promise<void>
  /** Whether an object already exists at `key`. */
  exists(key: string): Promise<boolean>
  /** Public, browser-reachable URL for the object at `key`. */
  publicUrl(key: string): string
}

/**
 * Encode a storage key as a URL path under `publicPrefix`.
 * The prefix is required: adapters choose `/uploads`, `/media`, a CDN origin, etc.
 */
export function buildPublicUrl(key: string, publicPrefix: string): string {
  const prefix = publicPrefix.replace(/\/+$/, '') || ''
  const encoded = key.split('/').filter(Boolean).map(encodeURIComponent).join('/')
  return `${prefix}/${encoded}`
}

/** Reject absolute paths, drive letters, and `..` segments. Shared by every driver. */
export function isUnsafeStorageKey(key: string): boolean {
  const normalized = key.replace(/\\/g, '/')
  if (!normalized || normalized.includes('\0')) {
    return true
  }
  if (normalized.startsWith('/') || /^[a-z]:/i.test(normalized)) {
    return true
  }
  return normalized.split('/').some(segment => segment === '..' || segment === '')
}
