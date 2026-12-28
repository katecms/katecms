/** SMTP used for CMS mail such as password reset. Empty `host` disables sending. */
export interface MailConfig {
  host?: string
  port?: number
  encryption?: 'none' | 'ssl' | 'starttls'
  username?: string
  password?: string
  fromEmail?: string
  fromName?: string
}

export interface ResolvedMailConfig {
  host: string
  port: number
  encryption: 'none' | 'ssl' | 'starttls'
  username: string
  password: string
  fromEmail: string
  fromName: string
}
