/** One form layout breakpoint. `name` is stored on the form and used in data attributes. */
export interface FormBreakpointConfig {
  name: string
  label?: string
  /** Builder canvas max width in pixels. `null` or omit for the full stage. */
  maxWidth?: number | null
}

/** Settings for the `katecmsFormBuilder` Nuxt module key. */
export interface FormBuilderConfig {
  /** Absolute directory for files submitted through forms. Empty uses `data/katecms-form`. */
  uploadDir?: string
  /** Largest accepted upload, in bytes. */
  maxFileBytes?: number
  breakpoints?: FormBreakpointConfig[]
}

export interface ResolvedFormBreakpoint {
  name: string
  label: string
  maxWidth: number | null
}

export interface ResolvedFormBuilderConfig {
  uploadDir: string
  maxFileBytes: number
  breakpoints: ResolvedFormBreakpoint[]
}

const BREAKPOINT_NAME = /^[a-z][a-z0-9-]{0,31}$/
const DEFAULT_MAX_FILE_BYTES = 10 * 1024 * 1024

const DEFAULT_BREAKPOINTS: ResolvedFormBreakpoint[] = [
  { name: 'phone', label: 'Phone', maxWidth: 390 },
  { name: 'tablet', label: 'Tablet', maxWidth: 768 },
  { name: 'desktop', label: 'Desktop', maxWidth: null },
]

export interface ResolveFormBuilderResult {
  config: ResolvedFormBuilderConfig
  warnings: string[]
}

function breakpointLabel(name: string, label: string | undefined): string {
  const text = label?.trim()
  if (text) {
    return text
  }
  return name.charAt(0).toUpperCase() + name.slice(1)
}

function resolveBreakpoints(input: FormBreakpointConfig[] | undefined, warnings: string[]): ResolvedFormBreakpoint[] {
  if (!input?.length) {
    if (input) {
      warnings.push('katecmsFormBuilder.breakpoints is empty. Using phone, tablet, and desktop.')
    }
    return DEFAULT_BREAKPOINTS.map(item => ({ ...item }))
  }
  const seen = new Set<string>()
  const next: ResolvedFormBreakpoint[] = []
  for (const item of input) {
    const name = typeof item?.name === 'string' ? item.name.trim().toLowerCase() : ''
    if (!BREAKPOINT_NAME.test(name)) {
      warnings.push(`Ignoring form breakpoint "${item?.name ?? ''}". Use a short lowercase name such as "desktop".`)
      continue
    }
    if (seen.has(name)) {
      warnings.push(`Ignoring duplicate form breakpoint "${name}".`)
      continue
    }
    seen.add(name)
    let maxWidth: number | null = null
    if (item.maxWidth != null && item.maxWidth !== 0) {
      const width = Number(item.maxWidth)
      if (Number.isFinite(width) && width > 0) {
        maxWidth = Math.round(width)
      }
      else {
        warnings.push(`Form breakpoint "${name}" has an invalid maxWidth. Using the full stage.`)
      }
    }
    next.push({
      name,
      label: breakpointLabel(name, item.label),
      maxWidth,
    })
  }
  if (!next.length) {
    warnings.push('No usable form breakpoints were configured. Using phone, tablet, and desktop.')
    return DEFAULT_BREAKPOINTS.map(item => ({ ...item }))
  }
  return next
}

/** Normalise `katecmsFormBuilder` from `nuxt.config`. */
export function resolveFormBuilderConfig(input: FormBuilderConfig | undefined): ResolveFormBuilderResult {
  const warnings: string[] = []
  const uploadDir = typeof input?.uploadDir === 'string' ? input.uploadDir.trim() : ''
  const rawMax = input?.maxFileBytes
  const maxFileBytes = typeof rawMax === 'number' && Number.isFinite(rawMax) && rawMax > 0
    ? Math.floor(rawMax)
    : DEFAULT_MAX_FILE_BYTES
  if (rawMax != null && maxFileBytes === DEFAULT_MAX_FILE_BYTES && rawMax !== DEFAULT_MAX_FILE_BYTES) {
    warnings.push('katecmsFormBuilder.maxFileBytes must be a positive number. Using 10MB.')
  }
  return {
    config: {
      uploadDir,
      maxFileBytes,
      breakpoints: resolveBreakpoints(input?.breakpoints, warnings),
    },
    warnings,
  }
}
