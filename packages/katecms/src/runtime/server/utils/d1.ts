import { useEvent } from 'nitropack/runtime'
import type { D1Database } from '@katecms/core'

interface CloudflareEvent {
  context?: {
    cloudflare?: { env?: Record<string, unknown> }
    _platform?: { cloudflare?: { env?: Record<string, unknown> } }
  }
}

let remembered: D1Database | undefined

function isD1Database(value: unknown): value is D1Database {
  return Boolean(
    value
    && typeof value === 'object'
    && typeof (value as D1Database).prepare === 'function',
  )
}

function cloudflareEnv(event: CloudflareEvent | undefined): Record<string, unknown> | undefined {
  return event?.context?.cloudflare?.env ?? event?.context?._platform?.cloudflare?.env
}

function readBinding(event: CloudflareEvent | undefined, name: string): D1Database | undefined {
  const value = cloudflareEnv(event)?.[name]
  return isD1Database(value) ? value : undefined
}

function requestEvent(): CloudflareEvent | undefined {
  try {
    return useEvent() as CloudflareEvent
  }
  catch {
    return undefined
  }
}

/** Keep the Worker D1 binding from the current request. */
export function rememberD1Binding(event: unknown, name: string): D1Database | undefined {
  const binding = readBinding(event as CloudflareEvent, name)
  if (binding) {
    remembered = binding
  }
  return binding
}

/** D1 binding for this isolate, from the last request or `useEvent()`. */
export function currentD1Binding(name: string): D1Database | undefined {
  if (remembered) {
    return remembered
  }
  return rememberD1Binding(requestEvent(), name)
}

export function missingD1BindingError(name: string): Error {
  return new Error(
    `[KateCMS] Cloudflare D1 binding "${name}" is missing. Set nitro.preset to a Cloudflare target and add a D1 binding with that name.`,
  )
}
