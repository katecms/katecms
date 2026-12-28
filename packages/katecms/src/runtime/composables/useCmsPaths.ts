import { useRuntimeConfig } from '#imports'
import { cmsAdminChildPath, cmsRoutePath } from '../utils/cms-paths'

export function useCmsPaths() {
  const config = useRuntimeConfig().public.katecms
  const admin = cmsRoutePath(config?.adminPath || 'admin')
  return {
    admin,
    media: `${admin}/media`,
    users: `${admin}/users`,
    user: (id: number | string) => `${admin}/users/${id}`,
    demoFields: `${admin}/demo-fields`,
    collection: (slug: string) => `${admin}/collections/${encodeURIComponent(slug)}`,
    collectionCreate: (slug: string) => `${admin}/collections/${encodeURIComponent(slug)}/create`,
    collectionEntry: (slug: string, id: number | string) =>
      `${admin}/collections/${encodeURIComponent(slug)}/${id}`,
    dictionary: (slug: string) => `${admin}/dictionaries/${encodeURIComponent(slug)}`,
    dictionaryTerm: (slug: string, id: number | string) =>
      `${admin}/dictionaries/${encodeURIComponent(slug)}/${id}`,
    option: (slug: string) => `${admin}/options/${encodeURIComponent(slug)}`,
    settings: `${admin}/settings`,
    translations: `${admin}/translations`,
    login: cmsAdminChildPath(config?.adminPath || 'admin', config?.loginPath || 'login'),
    register: cmsAdminChildPath(config?.adminPath || 'admin', config?.registerPath || 'register'),
    forgot: cmsAdminChildPath(config?.adminPath || 'admin', 'forgot'),
    reset: cmsAdminChildPath(config?.adminPath || 'admin', 'reset'),
  }
}
