interface ErrorLike {
  code?: unknown
  message?: unknown
  cause?: unknown
}

function asErrorLike(error: unknown): ErrorLike | undefined {
  if (!error || typeof error !== 'object') {
    return undefined
  }
  return error as ErrorLike
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

/**
 * English message for a Postgres or socket failure.
 * Returns undefined for ordinary query and validation errors.
 * Postgres on Windows may send the original text in a legacy code page,
 * so the code is preferred over the message bytes.
 */
export function describeDatabaseError(error: unknown): string | undefined {
  const seen = new Set<unknown>()
  let current: unknown = error
  while (current && !seen.has(current)) {
    seen.add(current)
    const record = asErrorLike(current)
    if (!record) {
      break
    }
    const code = text(record.code)
    const message = text(record.message)
    if (code === '3D000') {
      const name = message.match(/"([^"]+)"/)?.[1]
      return name
        ? `Database "${name}" does not exist.`
        : 'The database does not exist.'
    }
    if (code === '28P01' || code === '28000') {
      return 'Database login failed. Check the user and password.'
    }
    if (
      code === 'ECONNREFUSED'
      || code === 'ENOTFOUND'
      || code === 'ETIMEDOUT'
      || code === 'ECONNRESET'
      || code.startsWith('08')
    ) {
      return 'Could not connect to the database.'
    }
    if (/ECONNREFUSED|ENOTFOUND|ETIMEDOUT|ECONNRESET/.test(message)) {
      return 'Could not connect to the database.'
    }
    current = record.cause
  }
  return undefined
}
