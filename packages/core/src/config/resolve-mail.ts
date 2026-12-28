import type { MailConfig, ResolvedMailConfig } from './types'
import { defaults } from './defaults'

export interface ResolveMailResult {
  mail: ResolvedMailConfig
  warnings: string[]
}

function asEncryption(value: unknown): ResolvedMailConfig['encryption'] {
  return value === 'none' || value === 'ssl' || value === 'starttls' ? value : 'starttls'
}

function clampPort(value: unknown): number {
  const port = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(port)) {
    return defaults.mail.port
  }
  return Math.min(65535, Math.max(1, Math.round(port)))
}

function clip(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

/** Fill SMTP defaults. Sending stays off until both host and from address are set. */
export function resolveMailConfig(input: MailConfig | undefined): ResolveMailResult {
  const warnings: string[] = []
  const mail: ResolvedMailConfig = {
    host: clip(input?.host),
    port: clampPort(input?.port ?? defaults.mail.port),
    encryption: asEncryption(input?.encryption ?? defaults.mail.encryption),
    username: clip(input?.username),
    password: typeof input?.password === 'string' ? input.password : '',
    fromEmail: clip(input?.fromEmail),
    fromName: clip(input?.fromName),
  }
  if (mail.host && !mail.fromEmail) {
    warnings.push('katecms.mail.fromEmail is empty. Password reset mail will not be sent.')
  }
  return { mail, warnings }
}
