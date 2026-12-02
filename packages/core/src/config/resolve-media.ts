import type { CdnMediaConfig, ImageFormatOptions, ImageSize, MediaConfig, R2MediaConfig, ResolvedCdnMediaConfig, ResolvedImageFormat, ResolvedImageSize, ResolvedMediaConfig, ResolvedR2MediaConfig, ResolvedS3MediaConfig, S3MediaConfig } from './types'
import { defaults } from './defaults'
import { s3PublicBase } from '../media/storage/s3-url'

/** Default encoder quality used when a format is enabled with `true`. */
export const DEFAULT_IMAGE_QUALITY = 80

/** Default pixel budget for variant generation (~7071×7071). Larger sources are scaled down to fit. */
export const DEFAULT_MAX_INPUT_PIXELS = 50_000_000

/**
 * Reserved `imageSizes` name for the full-resolution copy.
 * Adapters must not allow this as a user preset name.
 */
export const RESERVED_SIZE_NAME = 'full'

export interface ResolveMediaResult {
  media: ResolvedMediaConfig
  warnings: string[]
}

function clampQuality(value: number): number {
  if (!Number.isFinite(value)) {
    return DEFAULT_IMAGE_QUALITY
  }
  return Math.min(100, Math.max(1, Math.round(value)))
}

function resolveImageFormat(value: boolean | ImageFormatOptions | undefined): ResolvedImageFormat | false {
  if (!value) {
    return false
  }
  const quality = typeof value === 'object' && typeof value.quality === 'number'
    ? clampQuality(value.quality)
    : DEFAULT_IMAGE_QUALITY
  return { quality }
}

function resolveImageSizes(sizes: ImageSize[] | undefined): { sizes: ResolvedImageSize[], warnings: string[] } {
  const warnings: string[] = []
  const seen = new Set<string>()
  const resolved: ResolvedImageSize[] = []
  for (const size of sizes ?? []) {
    if (typeof size?.name !== 'string' || size.name.length === 0) {
      continue
    }
    if (size.name === RESERVED_SIZE_NAME) {
      warnings.push(`imageSizes name "${RESERVED_SIZE_NAME}" is reserved and was ignored.`)
      continue
    }
    if (seen.has(size.name)) {
      warnings.push(`imageSizes name "${size.name}" is duplicated and was ignored.`)
      continue
    }
    seen.add(size.name)
    resolved.push({
      name: size.name,
      width: size.width ?? 0,
      height: size.height ?? 0,
      crop: size.crop ?? false,
    })
  }
  return { sizes: resolved, warnings }
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function resolveS3(config: S3MediaConfig | undefined, warnings: string[]): ResolvedS3MediaConfig | undefined {
  const bucket = text(config?.bucket)
  const accessKeyId = text(config?.accessKeyId)
  const secretAccessKey = text(config?.secretAccessKey)
  const missing = [
    !bucket ? 'bucket' : '',
    !accessKeyId ? 'accessKeyId' : '',
    !secretAccessKey ? 'secretAccessKey' : '',
  ].filter(Boolean)
  if (missing.length > 0) {
    warnings.push(`media.driver "s3" is missing ${missing.join(', ')}; using local.`)
    return undefined
  }
  const region = text(config?.region) || 'us-east-1'
  const endpoint = text(config?.endpoint) || undefined
  const forcePathStyle = config?.forcePathStyle ?? Boolean(endpoint)
  const publicUrl = s3PublicBase({
    bucket,
    region,
    endpoint,
    publicUrl: text(config?.publicUrl) || undefined,
    forcePathStyle,
  })
  return {
    bucket,
    region,
    endpoint,
    accessKeyId,
    secretAccessKey,
    publicUrl,
    forcePathStyle,
  }
}

function resolveCdn(config: CdnMediaConfig | undefined, warnings: string[]): ResolvedCdnMediaConfig | undefined {
  const baseUrl = text(config?.baseUrl).replace(/\/+$/, '')
  if (!baseUrl) {
    return undefined
  }
  if (!/^https?:\/\//i.test(baseUrl)) {
    warnings.push('media.cdn.baseUrl must be an absolute http(s) URL; ignoring it.')
    return undefined
  }
  return { baseUrl }
}

function resolveR2(
  config: R2MediaConfig | undefined,
  cdn: ResolvedCdnMediaConfig | undefined,
  warnings: string[],
): ResolvedR2MediaConfig | undefined {
  const accountId = text(config?.accountId)
  const bucket = text(config?.bucket)
  const accessKeyId = text(config?.accessKeyId)
  const secretAccessKey = text(config?.secretAccessKey)
  const missing = [
    !accountId ? 'accountId' : '',
    !bucket ? 'bucket' : '',
    !accessKeyId ? 'accessKeyId' : '',
    !secretAccessKey ? 'secretAccessKey' : '',
  ].filter(Boolean)
  if (missing.length > 0) {
    warnings.push(`media.driver "r2" is missing ${missing.join(', ')}; using local.`)
    return undefined
  }
  if (accountId.includes('/') || /\s/.test(accountId)) {
    warnings.push('media.r2.accountId is not a Cloudflare account id; using local.')
    return undefined
  }
  const publicUrl = text(config?.publicUrl).replace(/\/+$/, '')
  if (!publicUrl && !cdn) {
    warnings.push('media.driver "r2" has no public URL. Set r2.publicUrl or media.cdn.baseUrl; using local.')
    return undefined
  }
  return {
    accountId,
    bucket,
    accessKeyId,
    secretAccessKey,
    publicUrl: publicUrl || undefined,
  }
}

function resolveStorageDriver(
  driver: unknown,
  s3: S3MediaConfig | undefined,
  r2: R2MediaConfig | undefined,
  cdn: ResolvedCdnMediaConfig | undefined,
  warnings: string[],
): { driver: 'local' | 's3' | 'r2', s3?: ResolvedS3MediaConfig, r2?: ResolvedR2MediaConfig } {
  if (driver == null || driver === 'local') {
    return { driver: 'local' }
  }
  if (driver === 's3') {
    const resolved = resolveS3(s3, warnings)
    if (!resolved) {
      return { driver: 'local' }
    }
    return { driver: 's3', s3: resolved }
  }
  if (driver === 'r2') {
    const resolved = resolveR2(r2, cdn, warnings)
    if (!resolved) {
      return { driver: 'local' }
    }
    return { driver: 'r2', r2: resolved }
  }
  const label = typeof driver === 'string' && driver.trim() ? driver.trim() : String(driver)
  warnings.push(`media.driver "${label}" is not implemented; using local.`)
  return { driver: 'local' }
}

/** Whether `mimeType` is in the allow-list. An empty list allows nothing. */
export function isMimeAllowed(mimeType: string, allowed: string[]): boolean {
  return allowed.length > 0 && allowed.includes(mimeType)
}

/** Apply media defaults and normalise avif/webp/imageSizes. Does not set `dir`. */
export function resolveMediaConfig(config?: MediaConfig): ResolveMediaResult {
  const media = config ?? {}
  const { sizes, warnings } = resolveImageSizes(media.imageSizes)
  const defaultMaxFileSize = defaults.media.maxFileSize
  let maxFileSize = media.maxFileSize ?? defaultMaxFileSize
  if (!Number.isFinite(maxFileSize) || maxFileSize <= 0) {
    warnings.push(`maxFileSize must be greater than 0; using ${defaultMaxFileSize}.`)
    maxFileSize = defaultMaxFileSize
  }
  const cdn = resolveCdn(media.cdn, warnings)
  const storage = resolveStorageDriver(media.driver, media.s3, media.r2, cdn, warnings)
  const maxInputPixels = media.maxInputPixels ?? DEFAULT_MAX_INPUT_PIXELS
  return {
    media: {
      driver: storage.driver,
      s3: storage.s3,
      r2: storage.r2,
      cdn,
      maxFileSize,
      allowedMimeTypes: media.allowedMimeTypes ?? defaults.media.allowedMimeTypes,
      maxInputPixels: Number.isFinite(maxInputPixels) && maxInputPixels > 0
        ? maxInputPixels
        : DEFAULT_MAX_INPUT_PIXELS,
      avif: resolveImageFormat(media.avif),
      webp: resolveImageFormat(media.webp),
      imageSizes: sizes,
    },
    warnings,
  }
}
