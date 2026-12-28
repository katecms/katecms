import { createReadStream, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { isAbsolute, join, resolve, sep } from 'node:path'
import {
  defineNuxtModule,
  createResolver,
  addNitroPlugin,
  addServerHandler,
  addRouteMiddleware,
  addImports,
  addPlugin,
  extendPages,
} from '@nuxt/kit'
import type {
  CdnMediaConfig,
  KateCmsConfig,
  R2MediaConfig,
  ResolvedKateCmsConfig,
  S3MediaConfig,
} from '@katecms/core'
import {
  flattenNamedLabels,
  hasImageWork,
  mergeKateCmsConfig,
  readOptionLabel,
  resolveKateCmsConfig,
} from '@katecms/core'
import { addAdminComponents } from './admin-components'
import { uploadResponseHeaders } from './runtime/server/utils/upload-headers'

const require = createRequire(import.meta.url)

/** Leaflet's `main` is a UMD file. Vite serves it as ESM, so `L.map` is missing. */
function leafletEsmEntry(): string {
  return require.resolve('leaflet/dist/leaflet-src.esm.js')
}

function envText(name: string): string | undefined {
  const value = process.env[name]
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

/** Config wins. Empty env is ignored. Core does not read the process environment. */
function s3ConfigFromEnv(config: S3MediaConfig | undefined): S3MediaConfig {
  return {
    ...config,
    bucket: config?.bucket || envText('S3_BUCKET'),
    region: config?.region || envText('S3_REGION'),
    endpoint: config?.endpoint || envText('S3_ENDPOINT'),
    accessKeyId: config?.accessKeyId || envText('S3_ACCESS_KEY_ID') || envText('AWS_ACCESS_KEY_ID'),
    secretAccessKey: config?.secretAccessKey || envText('S3_SECRET_ACCESS_KEY') || envText('AWS_SECRET_ACCESS_KEY'),
    publicUrl: config?.publicUrl || envText('S3_PUBLIC_URL'),
    forcePathStyle: config?.forcePathStyle,
  }
}

function r2ConfigFromEnv(config: R2MediaConfig | undefined): R2MediaConfig {
  return {
    ...config,
    accountId: config?.accountId || envText('R2_ACCOUNT_ID'),
    bucket: config?.bucket || envText('R2_BUCKET'),
    accessKeyId: config?.accessKeyId || envText('R2_ACCESS_KEY_ID'),
    secretAccessKey: config?.secretAccessKey || envText('R2_SECRET_ACCESS_KEY'),
    publicUrl: config?.publicUrl || envText('R2_PUBLIC_URL'),
  }
}

function cdnConfigFromEnv(config: CdnMediaConfig | undefined): CdnMediaConfig {
  return {
    ...config,
    baseUrl: config?.baseUrl || envText('CDN_BASE_URL'),
  }
}

function envPort(name: string): number | undefined {
  const value = envText(name)
  if (!value) {
    return undefined
  }
  const port = Number(value)
  return Number.isFinite(port) ? port : undefined
}

function mailConfigFromEnv(config: KateCmsConfig['mail']): KateCmsConfig['mail'] {
  const encryption = config?.encryption || envText('SMTP_ENCRYPTION')
  return {
    ...config,
    host: config?.host || envText('SMTP_HOST'),
    port: config?.port ?? envPort('SMTP_PORT'),
    encryption: encryption === 'none' || encryption === 'ssl' || encryption === 'starttls'
      ? encryption
      : config?.encryption,
    username: config?.username || envText('SMTP_USERNAME'),
    password: config?.password || envText('SMTP_PASSWORD'),
    fromEmail: config?.fromEmail || envText('MAIL_FROM'),
    fromName: config?.fromName || envText('MAIL_FROM_NAME'),
  }
}

function resolveModuleSqliteFilename(rootDir: string, filename: string): string {
  const value = filename.trim()
  if (value === ':memory:' || isAbsolute(value) || value.startsWith('file:')) {
    return value
  }
  return join(rootDir, value)
}

function toPublicNavIcon(icon: unknown): string {
  return typeof icon === 'string' ? icon.trim() : ''
}

/**
 * Vite 8.3 CSS HMR rewrites bare flags (`vue`, `lang.scss`) to `vue=` / `lang.scss=`.
 * PostCSS then sees raw SCSS and reports `Unknown word $root`. Restore the flags
 * before the transform middleware. Fixed upstream in Vite 8.4.5.
 */
function restoreViteBareQueryFlags(url: string): string {
  const q = url.indexOf('?')
  if (q === -1) {
    return url
  }
  const search = url.slice(q + 1)
  if (!search.includes('vue=') && !search.includes('lang.')) {
    return url
  }
  const restored = search.split('&').map((part) => {
    const eq = part.indexOf('=')
    if (eq === -1) {
      return part
    }
    const key = part.slice(0, eq)
    const value = part.slice(eq + 1)
    if (value === '' && (key === 'vue' || key === 'direct' || key.startsWith('lang.'))) {
      return key
    }
    return part
  }).join('&')
  return `${url.slice(0, q)}?${restored}`
}

function toPublicCollections(collections: ResolvedKateCmsConfig['collections'], locale: string) {
  return Object.fromEntries(
    Object.entries(collections).map(([slug, def]) => [
      slug,
      {
        labels: flattenNamedLabels(def.labels, locale, locale),
        labelLocales: def.labels,
        icon: toPublicNavIcon(def.icon),
        public: def.public !== false,
        has_archive: typeof def.has_archive === 'string' ? def.has_archive : def.has_archive === true,
      },
    ]),
  )
}

function toPublicDictionaries(dictionaries: ResolvedKateCmsConfig['dictionaries'], locale: string) {
  return Object.fromEntries(
    Object.entries(dictionaries).map(([slug, def]) => [
      slug,
      {
        labels: flattenNamedLabels(def.labels, locale, locale),
        labelLocales: def.labels,
        icon: toPublicNavIcon(def.icon),
      },
    ]),
  )
}

function toPublicOptions(options: ResolvedKateCmsConfig['options'], locale: string) {
  return Object.fromEntries(
    Object.entries(options).map(([slug, def]) => [
      slug,
      {
        label: readOptionLabel(def.label, locale, locale),
        labelLocales: def.label,
        icon: toPublicNavIcon(def.icon),
      },
    ]),
  )
}

export default defineNuxtModule<KateCmsConfig>({
  meta: {
    name: 'katecms',
    configKey: 'katecms',
  },
  setup(options, nuxt) {
    nuxt.options.alias.leaflet = leafletEsmEntry()
    // Vite must load the ESM build. TypeScript should keep resolving `leaflet` to @types/leaflet.
    nuxt.hook('prepare:types', ({ tsConfig }) => {
      const paths = tsConfig.compilerOptions?.paths
      if (!paths) {
        return
      }
      delete paths.leaflet
      delete paths['leaflet/*']
    })

    const resolver = createResolver(import.meta.url)
    const existing = nuxt.options.runtimeConfig.katecms
    const existingDatabase = existing?.database
    const config = mergeKateCmsConfig({
      ...options,
      database: {
        driver: options.database?.driver
          ?? (existingDatabase?.driver === 'postgres'
            || existingDatabase?.driver === 'sqlite'
            || existingDatabase?.driver === 'd1'
            ? existingDatabase.driver
            : undefined),
        url: options.database?.url ?? existingDatabase?.url,
        sqliteFilename: options.database?.sqliteFilename ?? existingDatabase?.sqliteFilename,
        d1Binding: options.database?.d1Binding ?? existingDatabase?.d1Binding,
      },
      media: {
        ...options.media,
        s3: s3ConfigFromEnv(options.media?.s3),
        r2: r2ConfigFromEnv(options.media?.r2),
        cdn: cdnConfigFromEnv(options.media?.cdn),
      },
      mail: mailConfigFromEnv(options.mail),
    })
    const resolved = resolveKateCmsConfig(config)

    for (const warning of resolved.warnings) {
      console.warn(`[KateCMS] ${warning}`)
    }

    nuxt.options.runtimeConfig.katecms = {
      ...existing,
      ...resolved,
      flagsDir: resolver.resolve('./runtime/assets/img/countries'),
      globeFile: resolver.resolve('./runtime/assets/img/globe.svg'),
      database: {
        ...resolved.database,
        sqliteFilename: resolveModuleSqliteFilename(
          nuxt.options.rootDir,
          resolved.database.sqliteFilename,
        ),
      },
      media: {
        ...resolved.media,
        dir: join(nuxt.options.rootDir, 'public', 'uploads'),
      },
    }

    nuxt.options.runtimeConfig.public = nuxt.options.runtimeConfig.public || {}
    nuxt.options.runtimeConfig.public.katecms = {
      ...nuxt.options.runtimeConfig.public.katecms,
      adminPath: resolved.adminPath,
      loginPath: resolved.loginPath,
      registerPath: resolved.registerPath,
      registration: resolved.registration,
      adminLocale: resolved.adminLocale,
      locales: {
        ...resolved.locales,
        available: resolved.locales.available.map(item => ({
          ...item,
          flag: item.flag || `/_katecms/flags/${(item.locale.split('_')[1] || item.code).toLowerCase()}.png`,
        })),
      },
      imageVariants: hasImageWork(resolved.media),
      collections: toPublicCollections(resolved.collections, resolved.locales.default),
      dictionaries: toPublicDictionaries(resolved.dictionaries, resolved.locales.default),
      options: toPublicOptions(resolved.options, resolved.locales.default),
    }

    addNitroPlugin(resolver.resolve('./runtime/server/plugins/auto-migrate'))
    addNitroPlugin(resolver.resolve('./runtime/server/plugins/database-error'))
    addServerHandler({
      middleware: true,
      handler: resolver.resolve('./runtime/server/middleware/admin-headers'),
    })
    addServerHandler({
      route: '/_katecms/flags/:code',
      method: 'get',
      handler: resolver.resolve('./runtime/server/routes/katecms/flags/[code].get'),
    })
    addServerHandler({
      route: '/_katecms/globe.svg',
      method: 'get',
      handler: resolver.resolve('./runtime/server/routes/katecms/globe.get'),
    })

    const uploadsDir = join(nuxt.options.rootDir, 'public', 'uploads')
    nuxt.hook('nitro:config', (config) => {
      // PublicAssetDir has no ignore. From the server dir this becomes !uploads/** while copying public/.
      config.ignore = [...new Set([...(config.ignore ?? []), '../public/uploads/**'])]
    })
    nuxt.hook('vite:serverCreated', (server) => {
      const root = resolve(uploadsDir)
      server.middlewares.stack.unshift({
        route: '',
        handle(req: { url?: string, originalUrl?: string }, _res: unknown, next: () => void) {
          if (req.url) {
            req.url = restoreViteBareQueryFlags(req.url)
          }
          if (req.originalUrl) {
            req.originalUrl = restoreViteBareQueryFlags(req.originalUrl)
          }
          next()
        },
      })
      server.middlewares.stack.unshift({
        route: '',
        handle(req: { url?: string }, res: { statusCode: number, setHeader: (name: string, value: string) => void, end: () => void }, next: () => void) {
          const raw = (req.url || '').split('?')[0] || ''
          if (!raw.startsWith('/uploads/') || resolved.media.driver !== 'local') {
            next()
            return
          }
          let key: string
          try {
            key = decodeURIComponent(raw.slice('/uploads/'.length))
          }
          catch {
            res.statusCode = 404
            res.end()
            return
          }
          if (!key || key.split(/[/\\]/).some(part => part === '..' || part === '')) {
            res.statusCode = 404
            res.end()
            return
          }
          const file = resolve(root, key)
          const inside = file === root || file.startsWith(root + sep)
          if (!inside || !existsSync(file)) {
            next()
            return
          }
          for (const [name, value] of Object.entries(uploadResponseHeaders(key))) {
            res.setHeader(name, value)
          }
          createReadStream(file).pipe(res as unknown as NodeJS.WritableStream)
        },
      })
    })

    addServerHandler({
      route: '/api/_katecms/oembed',
      method: 'get',
      handler: resolver.resolve('./runtime/server/api/_katecms/oembed.get'),
    })

    addServerHandler({
      route: '/api/_katecms/media',
      method: 'get',
      handler: resolver.resolve('./runtime/server/api/_katecms/media/index.get'),
    })
    addServerHandler({
      route: '/api/_katecms/media',
      method: 'post',
      handler: resolver.resolve('./runtime/server/api/_katecms/media/index.post'),
    })
    addServerHandler({
      route: '/api/_katecms/media/:id',
      method: 'get',
      handler: resolver.resolve('./runtime/server/api/_katecms/media/[id].get'),
    })
    addServerHandler({
      route: '/api/_katecms/media/:id',
      method: 'patch',
      handler: resolver.resolve('./runtime/server/api/_katecms/media/[id].patch'),
    })
    addServerHandler({
      route: '/api/_katecms/media/:id',
      method: 'delete',
      handler: resolver.resolve('./runtime/server/api/_katecms/media/[id].delete'),
    })
    addServerHandler({
      route: '/api/_katecms/media/:id/regenerate',
      method: 'post',
      handler: resolver.resolve('./runtime/server/api/_katecms/media/[id]/regenerate.post'),
    })
    addServerHandler({
      route: '/api/_katecms/media/regenerate',
      method: 'post',
      handler: resolver.resolve('./runtime/server/api/_katecms/media/regenerate.post'),
    })
    addServerHandler({
      route: '/uploads/**',
      method: 'get',
      handler: resolver.resolve('./runtime/server/api/uploads/[...key].get'),
    })

    addServerHandler({
      route: '/api/_katecms/auth/state',
      method: 'get',
      handler: resolver.resolve('./runtime/server/api/_katecms/auth/state.get'),
    })
    addServerHandler({
      route: '/api/_katecms/settings',
      method: 'get',
      handler: resolver.resolve('./runtime/server/api/_katecms/settings.get'),
    })
    addServerHandler({
      route: '/api/_katecms/settings',
      method: 'patch',
      handler: resolver.resolve('./runtime/server/api/_katecms/settings.patch'),
    })
    addServerHandler({
      route: '/api/_katecms/menu',
      method: 'get',
      handler: resolver.resolve('./runtime/server/api/_katecms/menu.get'),
    })
    addServerHandler({
      route: '/api/_katecms/auth/login',
      method: 'post',
      handler: resolver.resolve('./runtime/server/api/_katecms/auth/login.post'),
    })
    addServerHandler({
      route: '/api/_katecms/auth/register',
      method: 'post',
      handler: resolver.resolve('./runtime/server/api/_katecms/auth/register.post'),
    })
    addServerHandler({
      route: '/api/_katecms/auth/forgot',
      method: 'post',
      handler: resolver.resolve('./runtime/server/api/_katecms/auth/forgot.post'),
    })
    addServerHandler({
      route: '/api/_katecms/auth/reset',
      method: 'post',
      handler: resolver.resolve('./runtime/server/api/_katecms/auth/reset.post'),
    })
    addServerHandler({
      route: '/api/_katecms/auth/logout',
      method: 'post',
      handler: resolver.resolve('./runtime/server/api/_katecms/auth/logout.post'),
    })
    addServerHandler({
      route: '/api/_katecms/users',
      method: 'get',
      handler: resolver.resolve('./runtime/server/api/_katecms/users.get'),
    })
    addServerHandler({
      route: '/api/_katecms/users',
      method: 'post',
      handler: resolver.resolve('./runtime/server/api/_katecms/users.post'),
    })
    addServerHandler({
      route: '/api/_katecms/users/:id',
      method: 'patch',
      handler: resolver.resolve('./runtime/server/api/_katecms/users/[id].patch'),
    })
    addServerHandler({
      route: '/api/_katecms/users/:id',
      method: 'delete',
      handler: resolver.resolve('./runtime/server/api/_katecms/users/[id].delete'),
    })

    addServerHandler({
      route: '/api/_katecms/collections/:collection',
      method: 'get',
      handler: resolver.resolve('./runtime/server/api/_katecms/collections/[collection].get'),
    })
    addServerHandler({
      route: '/api/_katecms/collections/:collection',
      method: 'post',
      handler: resolver.resolve('./runtime/server/api/_katecms/collections/[collection].post'),
    })
    addServerHandler({
      route: '/api/_katecms/collections/:collection/:id/revisions',
      method: 'get',
      handler: resolver.resolve('./runtime/server/api/_katecms/collections/[collection]/revisions.get'),
    })
    addServerHandler({
      route: '/api/_katecms/collections/:collection/:id/revisions/:revisionId',
      method: 'post',
      handler: resolver.resolve('./runtime/server/api/_katecms/collections/[collection]/revisions/[revisionId].post'),
    })
    addServerHandler({
      route: '/api/_katecms/collections/:collection/:id',
      method: 'get',
      handler: resolver.resolve('./runtime/server/api/_katecms/collections/[collection]/[id].get'),
    })
    addServerHandler({
      route: '/api/_katecms/collections/:collection/:id',
      method: 'patch',
      handler: resolver.resolve('./runtime/server/api/_katecms/collections/[collection]/[id].patch'),
    })
    addServerHandler({
      route: '/api/_katecms/collections/:collection/:id',
      method: 'delete',
      handler: resolver.resolve('./runtime/server/api/_katecms/collections/[collection]/[id].delete'),
    })
    addServerHandler({
      route: '/api/_katecms/collections/:collection/:id/translations',
      method: 'post',
      handler: resolver.resolve('./runtime/server/api/_katecms/collections/[collection]/[id]/translations.post'),
    })
    addServerHandler({
      route: '/api/_katecms/dictionaries/:dictionary',
      method: 'get',
      handler: resolver.resolve('./runtime/server/api/_katecms/dictionaries/[dictionary].get'),
    })
    addServerHandler({
      route: '/api/_katecms/dictionaries/:dictionary',
      method: 'post',
      handler: resolver.resolve('./runtime/server/api/_katecms/dictionaries/[dictionary].post'),
    })
    addServerHandler({
      route: '/api/_katecms/dictionaries/:dictionary/:id',
      method: 'get',
      handler: resolver.resolve('./runtime/server/api/_katecms/dictionaries/[dictionary]/[id].get'),
    })
    addServerHandler({
      route: '/api/_katecms/dictionaries/:dictionary/:id',
      method: 'patch',
      handler: resolver.resolve('./runtime/server/api/_katecms/dictionaries/[dictionary]/[id].patch'),
    })
    addServerHandler({
      route: '/api/_katecms/dictionaries/:dictionary/:id',
      method: 'delete',
      handler: resolver.resolve('./runtime/server/api/_katecms/dictionaries/[dictionary]/[id].delete'),
    })
    addServerHandler({
      route: '/api/_katecms/dictionaries/:dictionary/:id/translations',
      method: 'post',
      handler: resolver.resolve('./runtime/server/api/_katecms/dictionaries/[dictionary]/[id]/translations.post'),
    })
    addServerHandler({
      route: '/api/_katecms/translations',
      method: 'get',
      handler: resolver.resolve('./runtime/server/api/_katecms/translations.get'),
    })
    addServerHandler({
      route: '/api/_katecms/translations',
      method: 'patch',
      handler: resolver.resolve('./runtime/server/api/_katecms/translations.patch'),
    })
    addServerHandler({
      route: '/api/_katecms/options/:page',
      method: 'get',
      handler: resolver.resolve('./runtime/server/api/_katecms/options/[page].get'),
    })
    addServerHandler({
      route: '/api/_katecms/options/:page',
      method: 'patch',
      handler: resolver.resolve('./runtime/server/api/_katecms/options/[page].patch'),
    })
    addServerHandler({
      route: '/api/_katecms/relation/entries',
      method: 'get',
      handler: resolver.resolve('./runtime/server/api/_katecms/relation/entries.get'),
    })
    addServerHandler({
      route: '/api/_katecms/relation/terms',
      method: 'get',
      handler: resolver.resolve('./runtime/server/api/_katecms/relation/terms.get'),
    })

    addServerHandler({
      route: '/api/_katecms/resolve',
      method: 'get',
      handler: resolver.resolve('./runtime/server/api/_katecms/resolve.get'),
    })
    addServerHandler({
      route: '/api/_katecms/query',
      method: 'get',
      handler: resolver.resolve('./runtime/server/api/_katecms/query.get'),
    })
    addServerHandler({
      route: '/api/_katecms/terms',
      method: 'get',
      handler: resolver.resolve('./runtime/server/api/_katecms/terms.get'),
    })

    addRouteMiddleware({
      name: 'katecms-auth-guard',
      path: resolver.resolve('./runtime/middleware/auth-guard'),
      global: true,
    })
    addPlugin(resolver.resolve('./runtime/plugins/locale-direction'))

    addImports([
      {
        name: 'useAuth',
        from: resolver.resolve('./runtime/composables/useAuth'),
      },
      {
        name: 'useAdminI18n',
        from: resolver.resolve('./runtime/composables/useAdminI18n'),
      },
      {
        name: 'useCmsPaths',
        from: resolver.resolve('./runtime/composables/useCmsPaths'),
      },
      {
        name: 'getCollection',
        from: resolver.resolve('./runtime/composables/getCollection'),
      },
      {
        name: 'getQueryCollection',
        from: resolver.resolve('./runtime/composables/getQueryCollection'),
      },
      {
        name: 'getTerms',
        from: resolver.resolve('./runtime/composables/getTerms'),
      },
      {
        name: 'getOptions',
        from: resolver.resolve('./runtime/composables/getOptions'),
      },
      {
        name: 'useKateCmsEntrySidebar',
        from: resolver.resolve('./runtime/composables/useKateCmsExtensions'),
      },
      {
        name: 'registerKateCmsEntrySidebarTab',
        from: resolver.resolve('./runtime/composables/useKateCmsExtensions'),
      },
      {
        name: 'useKateCmsTermPanels',
        from: resolver.resolve('./runtime/composables/useKateCmsExtensions'),
      },
      {
        name: 'useKateCmsMenuItems',
        from: resolver.resolve('./runtime/composables/useKateCmsExtensions'),
      },
    ])

    addAdminComponents({
      path: resolver.resolve('./runtime/internal'),
      prefix: 'KateCms',
    })

    // Pages
    extendPages((pages) => {
      pages.push(
        {
          name: 'admin',
          path: `/${resolved.adminPath}`,
          file: resolver.resolve('./runtime/pages/index.vue'),
          meta: {
            layout: false,
          },
          children: [
            {
              name: 'admin-index',
              path: '',
              file: resolver.resolve('./runtime/pages/admin/index.vue'),
            },
            {
              name: 'admin-login',
              path: resolved.loginPath.replace(/^\/+|\/+$/g, ''),
              file: resolver.resolve('./runtime/pages/admin/login.vue'),
            },
            {
              name: 'admin-register',
              path: resolved.registerPath.replace(/^\/+|\/+$/g, ''),
              file: resolver.resolve('./runtime/pages/admin/register.vue'),
            },
            {
              name: 'admin-forgot',
              path: 'forgot',
              file: resolver.resolve('./runtime/pages/admin/forgot.vue'),
            },
            {
              name: 'admin-reset',
              path: 'reset',
              file: resolver.resolve('./runtime/pages/admin/reset.vue'),
            },
            {
              name: 'admin-media',
              path: 'media',
              file: resolver.resolve('./runtime/pages/admin/media.vue'),
            },
            {
              name: 'admin-users',
              path: 'users',
              file: resolver.resolve('./runtime/pages/admin/users/index.vue'),
            },
            {
              name: 'admin-users-create',
              path: 'users/create',
              file: resolver.resolve('./runtime/pages/admin/users/create.vue'),
            },
            {
              name: 'admin-users-id',
              path: 'users/:id',
              file: resolver.resolve('./runtime/pages/admin/users/[id].vue'),
            },
            {
              name: 'admin-collections',
              path: 'collections/:collection',
              file: resolver.resolve('./runtime/pages/admin/collections/index.vue'),
            },
            {
              name: 'admin-collections-create',
              path: 'collections/:collection/create',
              file: resolver.resolve('./runtime/pages/admin/collections/create.vue'),
            },
            {
              name: 'admin-collections-id',
              path: 'collections/:collection/:id',
              file: resolver.resolve('./runtime/pages/admin/collections/[id].vue'),
            },
            {
              name: 'admin-dictionaries',
              path: 'dictionaries/:dictionary',
              file: resolver.resolve('./runtime/pages/admin/dictionaries/index.vue'),
            },
            {
              name: 'admin-dictionaries-id',
              path: 'dictionaries/:dictionary/:id',
              file: resolver.resolve('./runtime/pages/admin/dictionaries/[id].vue'),
            },
            {
              name: 'admin-settings',
              path: 'settings',
              file: resolver.resolve('./runtime/pages/admin/settings.vue'),
            },
            {
              name: 'admin-translations',
              path: 'translations',
              file: resolver.resolve('./runtime/pages/admin/translations.vue'),
            },
            {
              name: 'admin-options',
              path: 'options/:page',
              file: resolver.resolve('./runtime/pages/admin/options/[page].vue'),
            },
            // DEMO FIELDS
            {
              name: 'admin-demo-fields',
              path: 'demo-fields',
              file: resolver.resolve('./runtime/pages/admin/demo-fields.vue'),
            },
          ],
        },
      )
    })
  },
})

declare module '@nuxt/schema' {
  interface NuxtConfig {
    katecms?: KateCmsConfig
  }
  interface RuntimeConfig {
    katecms: ResolvedKateCmsConfig & { flagsDir: string, globeFile: string }
  }
  interface PublicRuntimeConfig {
    katecms: {
      adminPath: string
      loginPath: string
      registerPath: string
      registration: boolean
      adminLocale: string
      locales: ResolvedKateCmsConfig['locales']
      imageVariants: boolean
      collections: Record<string, {
        labels: { name: string, singularName: string }
        labelLocales: unknown
        icon: string
        public: boolean
        has_archive: boolean | string
      }>
      dictionaries: Record<string, {
        labels: { name: string, singularName: string }
        labelLocales: unknown
        icon: string
      }>
      options: Record<string, {
        label: string
        labelLocales: unknown
        icon: string
      }>
    }
  }
}

declare module 'nuxt/schema' {
  interface NuxtConfig {
    katecms?: KateCmsConfig
  }
  interface RuntimeConfig {
    katecms: ResolvedKateCmsConfig & { flagsDir: string, globeFile: string }
  }
  interface PublicRuntimeConfig {
    katecms: {
      adminPath: string
      loginPath: string
      registerPath: string
      registration: boolean
      adminLocale: string
      locales: ResolvedKateCmsConfig['locales']
      imageVariants: boolean
      collections: Record<string, {
        labels: { name: string, singularName: string }
        labelLocales: unknown
        icon: string
        public: boolean
        has_archive: boolean | string
      }>
      dictionaries: Record<string, {
        labels: { name: string, singularName: string }
        labelLocales: unknown
        icon: string
      }>
      options: Record<string, {
        label: string
        labelLocales: unknown
        icon: string
      }>
    }
  }
}
