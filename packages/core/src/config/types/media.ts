/**
 * User-facing media configuration.
 *
 * Storage directory and public URL prefix are filled in by the framework adapter.
 * Core only knows upload limits, MIME types, and image-variant presets.
 */
export interface MediaConfig {
  /**
   * Where file bytes are written. `local` uses `dir`. `s3` uses `s3`. `r2` uses `r2`.
   * Any other name warns and stays `local`. The `media` row stores the key, not the bytes.
   */
  driver?: string
  /**
   * Bucket settings when `driver` is `s3`.
   * Missing bucket or keys keep the driver on `local` and warn.
   */
  s3?: S3MediaConfig
  /**
   * Cloudflare R2 when `driver` is `r2`.
   * Missing account, bucket, or keys keep the driver on `local` and warn.
   * A browser URL requires `publicUrl` or `cdn.baseUrl`.
   */
  r2?: R2MediaConfig
  /**
   * Public origin for file URLs. Does not receive uploads.
   * When set, it replaces the driver URL (`/uploads`, the S3 host, or `r2.publicUrl`).
   */
  cdn?: CdnMediaConfig
  /** Maximum upload size in megabytes. Defaults to 10. */
  maxFileSize?: number
  /**
   * Allowed MIME types. An empty array allows nothing.
   * Omit the option to use the built-in default list.
   */
  allowedMimeTypes?: string[]
  /**
   * Pixel budget (width × height) for generated variants.
   * Larger sources are scaled down to fit. Defaults to 50_000_000 (~7071×7071).
   * Headers above sharp's ceiling (16383×16383) are rejected before decode.
   */
  maxInputPixels?: number
  /**
   * Generate an AVIF copy of every uploaded raster image (and of each registered
   * `imageSizes` entry). `true` uses the default quality (80); pass an object to
   * override it. Disabled by default.
   */
  avif?: boolean | ImageFormatOptions
  /**
   * Generate a WebP copy of every uploaded raster image (and of each registered
   * `imageSizes` entry). `true` uses the default quality (80); pass an object to
   * override it. Disabled by default.
   */
  webp?: boolean | ImageFormatOptions
  /**
   * Named resize presets generated for every uploaded raster image.
   * For each entry a resized copy is produced in the original format plus any
   * enabled `avif` / `webp` formats. Empty by default.
   */
  imageSizes?: ImageSize[]
}

/** Per-format encoder options. */
export interface ImageFormatOptions {
  /** Encoder quality (1–100). Defaults to 80. */
  quality?: number
}

/**
 * A named resize preset.
 *
 * A `0` (or omitted) dimension means "scale proportionally to the other side".
 * Images are never enlarged beyond their intrinsic size.
 */
export interface ImageSize {
  /** Unique label, e.g. `medium`, `large`. Used in the variant metadata. */
  name: string
  /** Target width in px. `0` = proportional to `height`. */
  width?: number
  /** Target height in px. `0` = proportional to `width`. */
  height?: number
  /**
   * When `true`, the image is cropped to exactly cover `width`×`height`
   * (`fit: cover`). When `false` (default), it is scaled to fit inside the box
   * without cropping (`fit: inside`).
   */
  crop?: boolean
}

/** A generated image format, fully resolved with its quality. */
export interface ResolvedImageFormat {
  quality: number
}

/** A fully-resolved resize preset (no optional fields). */
export interface ResolvedImageSize {
  name: string
  width: number
  height: number
  crop: boolean
}

/** Bucket connection. Secrets stay on the server config, not in the public runtime config. */
export interface S3MediaConfig {
  bucket?: string
  /** Defaults to `us-east-1` when omitted. */
  region?: string
  /** Custom S3 endpoint. Path-style requests are used unless `forcePathStyle` is false. */
  endpoint?: string
  accessKeyId?: string
  secretAccessKey?: string
  /**
   * Browser origin for object URLs, without a trailing slash.
   * Omit to use the bucket hostname. This is not a separate CDN driver.
   */
  publicUrl?: string
  forcePathStyle?: boolean
}

export interface ResolvedS3MediaConfig {
  bucket: string
  region: string
  endpoint?: string
  accessKeyId: string
  secretAccessKey: string
  publicUrl: string
  forcePathStyle: boolean
}

/** Cloudflare R2 connection. The API host is derived from `accountId` and is not public. */
export interface R2MediaConfig {
  accountId?: string
  bucket?: string
  accessKeyId?: string
  secretAccessKey?: string
  /** r2.dev or a custom domain. Omit only when `cdn.baseUrl` is set. */
  publicUrl?: string
}

export interface ResolvedR2MediaConfig {
  accountId: string
  bucket: string
  accessKeyId: string
  secretAccessKey: string
  publicUrl?: string
}

/** Browser origin. Empty or relative values are ignored. */
export interface CdnMediaConfig {
  baseUrl?: string
}

export interface ResolvedCdnMediaConfig {
  baseUrl: string
}

/**
 * Media config after defaults and format/size normalisation.
 * `dir` is optional: the Nuxt/Next adapter sets the absolute upload directory.
 */
export interface ResolvedMediaConfig {
  driver: 'local' | 's3' | 'r2'
  /** Present only when `driver` is `s3`. */
  s3?: ResolvedS3MediaConfig
  /** Present only when `driver` is `r2`. */
  r2?: ResolvedR2MediaConfig
  /** Present when `cdn.baseUrl` is an absolute http(s) URL. */
  cdn?: ResolvedCdnMediaConfig
  dir?: string
  maxFileSize: number
  allowedMimeTypes: string[]
  maxInputPixels: number
  avif: ResolvedImageFormat | false
  webp: ResolvedImageFormat | false
  imageSizes: ResolvedImageSize[]
}
