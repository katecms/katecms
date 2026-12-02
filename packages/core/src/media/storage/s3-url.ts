/** Inputs for the browser-facing base URL of an S3 object. No network. */
export interface S3PublicUrlInput {
  bucket: string
  region: string
  endpoint?: string
  /** Explicit origin. Wins over the bucket hostname. This is not a CDN driver. */
  publicUrl?: string
  forcePathStyle: boolean
}

function trimSlash(value: string): string {
  return value.replace(/\/+$/, '')
}

/**
 * Base URL the browser uses for an object key.
 * An explicit `publicUrl` wins. A custom endpoint uses path style by default
 * (`https://endpoint/bucket`). AWS without an endpoint uses the virtual host.
 */
export function s3PublicBase(input: S3PublicUrlInput): string {
  const explicit = input.publicUrl?.trim()
  if (explicit) {
    return trimSlash(explicit)
  }
  const endpoint = input.endpoint?.trim()
  if (endpoint) {
    const base = trimSlash(endpoint)
    if (input.forcePathStyle) {
      return `${base}/${input.bucket}`
    }
    const url = new URL(base)
    url.hostname = `${input.bucket}.${url.hostname}`
    return trimSlash(url.toString())
  }
  return `https://${input.bucket}.s3.${input.region}.amazonaws.com`
}
