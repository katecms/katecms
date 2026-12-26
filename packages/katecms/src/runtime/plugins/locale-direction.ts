import { defineNuxtPlugin, useHead, useRoute, useRuntimeConfig } from '#imports'
import { adminUiDirection, localeDirection, splitPublicLocale } from '@katecms/core'
import { useAdminI18n } from '../composables/useAdminI18n'
import { cmsRoutePath, isCmsAdminPath } from '../utils/cms-paths'

export default defineNuxtPlugin(() => {
  const route = useRoute()
  const config = useRuntimeConfig()
  const { locale: adminLocale } = useAdminI18n()

  useHead(() => {
    const locales = config.public.katecms?.locales
    const adminPath = config.public.katecms?.adminPath || 'admin'
    const path = route.path
    const admin = path === cmsRoutePath(adminPath) || isCmsAdminPath(path, adminPath)
    const code = admin
      ? adminLocale.value
      : splitPublicLocale(path, locales ?? {
        enabled: false,
        default: 'en',
        available: [{ name: 'English', code: 'en', locale: 'en_US', flag: '', direction: 'ltr', default: true }],
      }).locale
    return {
      htmlAttrs: {
        dir: admin ? adminUiDirection(code) : localeDirection(locales, code),
        lang: code,
      },
    }
  })
})
