import { prefixPublicPath } from '@katecms/core'
import type { ResolvedLocales } from '@katecms/core'

/** Public path with the locale prefix, keeping a query string such as preview. */
export function localizedPublicPath(
  path: string | null | undefined,
  locale: string | undefined,
  locales: ResolvedLocales | undefined,
): string | null {
  if (!path) {
    return null
  }
  const resolved = locales ?? {
    enabled: false,
    default: 'en',
    available: [{ name: 'English', code: 'en', locale: 'en_US', flag: '', direction: 'ltr', default: true }],
  }
  const queryAt = path.indexOf('?')
  const base = queryAt === -1 ? path : path.slice(0, queryAt)
  const query = queryAt === -1 ? '' : path.slice(queryAt)
  return `${prefixPublicPath(base, locale || resolved.default, resolved)}${query}`
}
