import { Buffer } from 'node:buffer'
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3'
import { buildPublicUrl, isUnsafeStorageKey } from './interface'
import type { MediaStorage } from './interface'
import { s3PublicBase } from './s3-url'
import type { S3PublicUrlInput } from './s3-url'

export interface S3MediaStorageOptions extends S3PublicUrlInput {
  accessKeyId: string
  secretAccessKey: string
}

/** Narrow stand-in so tests can store bytes without a network call. */
export interface S3ObjectApi {
  put(key: string, data: Buffer | Uint8Array): Promise<void>
  get(key: string): Promise<Buffer>
  delete(key: string): Promise<void>
  exists(key: string): Promise<boolean>
}

function assertKey(key: string): void {
  if (isUnsafeStorageKey(key)) {
    throw new Error(`Refusing to access an unsafe storage key: ${key}`)
  }
}

function clientApi(options: S3MediaStorageOptions): S3ObjectApi {
  const client = new S3Client({
    region: options.region,
    endpoint: options.endpoint?.trim() || undefined,
    forcePathStyle: options.forcePathStyle,
    credentials: {
      accessKeyId: options.accessKeyId,
      secretAccessKey: options.secretAccessKey,
    },
  })
  const bucket = options.bucket

  return {
    async put(key, data) {
      await client.send(new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: data,
      }))
    },

    async get(key) {
      const response = await client.send(new GetObjectCommand({
        Bucket: bucket,
        Key: key,
      }))
      if (!response.Body) {
        throw new Error(`[KateCMS] S3 object "${key}" is empty.`)
      }
      return Buffer.from(await response.Body.transformToByteArray())
    },

    async delete(key) {
      await client.send(new DeleteObjectCommand({
        Bucket: bucket,
        Key: key,
      }))
    },

    async exists(key) {
      try {
        await client.send(new HeadObjectCommand({
          Bucket: bucket,
          Key: key,
        }))
        return true
      }
      catch (error) {
        const name = error instanceof Error ? error.name : ''
        const status = error && typeof error === 'object' && '$metadata' in error
          ? (error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode
          : undefined
        if (name === 'NotFound' || name === 'NoSuchKey' || status === 404) {
          return false
        }
        throw error
      }
    },
  }
}

/**
 * S3-compatible object storage. Bytes live in the bucket.
 * The `media` table keeps the key and metadata. `publicUrl` is the browser address.
 */
export function createS3MediaStorage(
  options: S3MediaStorageOptions & { api?: S3ObjectApi },
): MediaStorage {
  const api = options.api ?? clientApi(options)
  const base = s3PublicBase(options)

  return {
    async put(key, data) {
      assertKey(key)
      await api.put(key, data)
    },

    async get(key) {
      assertKey(key)
      return api.get(key)
    },

    async delete(key) {
      assertKey(key)
      await api.delete(key).catch((error: unknown) => {
        const name = error instanceof Error ? error.name : ''
        const status = error && typeof error === 'object' && '$metadata' in error
          ? (error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode
          : undefined
        if (name === 'NotFound' || name === 'NoSuchKey' || status === 404) {
          return
        }
        throw error
      })
    },

    async exists(key) {
      assertKey(key)
      return api.exists(key)
    },

    publicUrl(key) {
      assertKey(key)
      return buildPublicUrl(key, base)
    },
  }
}
