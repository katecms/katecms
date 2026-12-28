import { createError } from 'h3'
import { useRuntimeConfig } from '#imports'
import nodemailer from 'nodemailer'
import type { ResolvedMailConfig } from '@katecms/core'

function mailConfig(): ResolvedMailConfig {
  return useRuntimeConfig().katecms.mail
}

export function mailSendingEnabled(): boolean {
  const mail = mailConfig()
  return Boolean(mail.host && mail.fromEmail)
}

function createTransport(mail: ResolvedMailConfig) {
  return nodemailer.createTransport({
    host: mail.host,
    port: mail.port,
    secure: mail.encryption === 'ssl',
    auth: mail.username ? { user: mail.username, pass: mail.password } : undefined,
    requireTLS: mail.encryption === 'starttls',
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  })
}

function formatFrom(name: string, email: string): string {
  const clean = name.replace(/[\r\n"]/g, '').trim()
  return clean ? `"${clean}" <${email}>` : email
}

/** Send a CMS message. Throws when SMTP is unset or the transport fails. */
export async function sendCmsMail(options: {
  to: string
  subject: string
  text: string
}): Promise<void> {
  const mail = mailConfig()
  if (!mail.host || !mail.fromEmail) {
    throw createError({
      statusCode: 500,
      statusMessage: 'Mail is not configured.',
      message: 'Mail is not configured.',
    })
  }
  const transport = createTransport(mail)
  try {
    await transport.sendMail({
      from: formatFrom(mail.fromName, mail.fromEmail),
      to: options.to,
      subject: options.subject,
      text: options.text,
    })
  }
  finally {
    transport.close()
  }
}
