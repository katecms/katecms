import { localeCountryCode } from '@katecms/core'

export function bundledFlagUrl(localeTag: string | undefined, code: string, flag?: string): string {
  const custom = flag?.trim() ?? ''
  if (custom) {
    return custom
  }
  const country = localeCountryCode(localeTag ?? '', code)
  return country ? `/_katecms/flags/${country}.png` : ''
}
