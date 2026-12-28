import { abortNavigation, createError, defineNuxtRouteMiddleware, navigateTo, useRequestFetch, useRuntimeConfig } from '#imports'
import { isMultilingualLocales } from '@katecms/core'
import type { AuthState } from '@katecms/core'
import { parseAuthError } from '../utils/auth-error'
import { cmsAdminChildPath, cmsRoutePath, isCmsAdminPath } from '../utils/cms-paths'

/**
 * Global guard for CMS routes (`/admin/login`, `/admin/register`, `/admin/**`):
 *
 * 1. First-run — an empty users table sends guests to `/admin/register`.
 * 2. Guests hitting other `/admin` pages go to `/admin/login` once accounts exist.
 * 3. Authenticated users are kept out of login and register (sent to `/admin`).
 * 4. A failed auth snapshot (database down or missing) is an error page, not first-run registration.
 */
export default defineNuxtRouteMiddleware(async (to) => {
  const paths = useRuntimeConfig().public.katecms
  const adminPath = paths?.adminPath || 'admin'
  const login = cmsAdminChildPath(adminPath, paths?.loginPath || 'login')
  const register = cmsAdminChildPath(adminPath, paths?.registerPath || 'register')
  const forgot = cmsAdminChildPath(adminPath, 'forgot')
  const reset = cmsAdminChildPath(adminPath, 'reset')

  const path = to.path.length > 1 ? to.path.replace(/\/+$/, '') : to.path
  const isLogin = path === login
  const isRegister = path === register
  const isForgot = path === forgot
  const isReset = path === reset
  const isPublicAuth = isLogin || isRegister || isForgot || isReset
  const isAdmin = isCmsAdminPath(path, adminPath) && !isPublicAuth

  if (!isPublicAuth && !isAdmin) {
    return
  }

  const request = useRequestFetch()
  let auth: AuthState
  try {
    auth = await request<AuthState>('/api/_katecms/auth/state')
  }
  catch (error) {
    const parsed = parseAuthError(error, 'The database is unavailable.')
    return abortNavigation(createError({
      statusCode: 503,
      statusMessage: parsed.message,
      message: parsed.message,
      fatal: true,
    }))
  }
  const user = auth.user ?? null
  const hasUsers = auth.hasUsers === true
  const admin = cmsRoutePath(adminPath)

  if (user) {
    if (isLogin || isRegister) {
      return navigateTo(admin)
    }
    if (isForgot || isReset) {
      return
    }
    const translations = cmsAdminChildPath(adminPath, 'translations')
    if (path === translations && !isMultilingualLocales(paths?.locales)) {
      return navigateTo(admin)
    }
    return
  }

  const registrationOpen = paths?.registration === true
  const entry = hasUsers ? login : register

  if (isAdmin) {
    return navigateTo(entry)
  }
  if (isRegister && hasUsers && !registrationOpen) {
    return navigateTo(login)
  }
  if (isLogin && !hasUsers) {
    return navigateTo(register)
  }
  if ((isForgot || isReset) && !hasUsers) {
    return navigateTo(register)
  }
})
