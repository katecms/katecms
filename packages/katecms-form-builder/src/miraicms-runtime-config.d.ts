import type { ResolvedKateCmsConfig } from '@katecms/core'

interface KateCmsPublicConfig {
  adminPath: string
  loginPath: string
  registerPath: string
  registration: boolean
  collections: Record<string, {
    labels: { name: string, singularName: string }
    icon: string
    public: boolean
    has_archive: boolean | string
  }>
  dictionaries: Record<string, {
    labels: { name: string, singularName: string }
    icon: string
  }>
  options: Record<string, {
    label: string
    icon: string
  }>
}

interface FormBuilderRuntimeConfig {
  uploadDir: string
  maxFileBytes: number
  breakpoints: Array<{
    name: string
    label: string
    maxWidth: number | null
  }>
}

declare module '@nuxt/schema' {
  interface RuntimeConfig {
    katecms: ResolvedKateCmsConfig
    katecmsFormBuilder: FormBuilderRuntimeConfig
  }
  interface PublicRuntimeConfig {
    katecms: KateCmsPublicConfig
    katecmsFormBuilder: {
      breakpoints: FormBuilderRuntimeConfig['breakpoints']
    }
  }
}

declare module 'nuxt/schema' {
  interface RuntimeConfig {
    katecms: ResolvedKateCmsConfig
    katecmsFormBuilder: FormBuilderRuntimeConfig
  }
  interface PublicRuntimeConfig {
    katecms: KateCmsPublicConfig
    katecmsFormBuilder: {
      breakpoints: FormBuilderRuntimeConfig['breakpoints']
    }
  }
}
