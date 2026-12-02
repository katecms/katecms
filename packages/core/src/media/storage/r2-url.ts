/** S3 API host for a Cloudflare account. Not a URL a browser can open. */
export function r2ApiEndpoint(accountId: string): string {
  return `https://${accountId}.r2.cloudflarestorage.com`
}
