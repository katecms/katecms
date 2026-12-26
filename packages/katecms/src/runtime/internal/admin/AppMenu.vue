<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRuntimeConfig } from '#imports'
import { isMultilingualLocales } from '@katecms/core'
import { useCmsPaths } from '../../composables/useCmsPaths'
import type { PublicCollectionNav } from '../../utils/collections'
import type { PublicDictionaryNav } from '../../utils/dictionaries'
import type { PublicOptionNav } from '../../utils/options'
import { useKateCmsMenuItems } from '../../composables/useKateCmsExtensions'
import { useMenuAccess } from '../../composables/useMenuAccess'
import { useAdminI18n } from '../../composables/useAdminI18n'
import { useConfigTranslations } from '../../composables/useConfigTranslations'
import { useContentLocale } from '../../composables/useContentLocale'

const rootClass = 'katecms-menu'
const route = useRoute()
const paths = useCmsPaths()
const runtimeConfig = useRuntimeConfig()
const extraMenu = useKateCmsMenuItems()
const menuAccess = useMenuAccess()
const { t } = useAdminI18n()
const { namedLabel, tx } = useConfigTranslations()
const { locales } = useContentLocale()
const visibleAccess = computed(() => new Set(menuAccess.data.value?.visible ?? []))

type MenuItem = {
  key: string
  label: string
  to: string
  icon: string
  active: boolean
}

type MenuGroup = {
  key: string
  label?: string
  items: MenuItem[]
}

const DASHBOARD_ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M4 4h7v7H4V4Zm9 0h7v5h-7V4ZM4 13h7v7H4v-7Zm9 7v-9h7v9h-7Z" stroke="currentColor" stroke-width="1.6"/></svg>'
const COLLECTION_ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M7 3h7l5 5v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" stroke="currentColor" stroke-width="1.6"/><path d="M14 3v5h5" stroke="currentColor" stroke-width="1.6"/></svg>'
const DICTIONARY_ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M7 4h10a2 2 0 0 1 2 2v14l-7-3-7 3V6a2 2 0 0 1 2-2Z" stroke="currentColor" stroke-width="1.6"/><path d="M9 8h6M9 12h6" stroke="currentColor" stroke-width="1.6"/></svg>'
const MEDIA_ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><rect x="3" y="5" width="18" height="14" rx="2" stroke="currentColor" stroke-width="1.6"/><path d="m3 16 5-5 4 4 3-3 6 6" stroke="currentColor" stroke-width="1.6"/><circle cx="9" cy="9" r="1.4" fill="currentColor"/></svg>'
const USERS_ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="9" cy="8" r="3" stroke="currentColor" stroke-width="1.6"/><path d="M4 19c0-2.8 2.2-5 5-5h0c2.8 0 5 2.2 5 5" stroke="currentColor" stroke-width="1.6"/><circle cx="17" cy="9" r="2.2" stroke="currentColor" stroke-width="1.6"/><path d="M16.2 14.2c2.2.4 3.8 2.3 3.8 4.8" stroke="currentColor" stroke-width="1.6"/></svg>'
const OPTIONS_ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="1.6"/><path d="M12 3.5v2.2M12 18.3v2.2M4.9 6.5l1.6 1.6M17.5 16.9l1.6 1.6M3.5 12h2.2M18.3 12h2.2M4.9 17.5l1.6-1.6M17.5 7.1l1.6-1.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>'
const TRANSLATIONS_ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36"><path fill="currentColor" d="M18 0C8.059 0 0 8.059 0 18s8.059 18 18 18 18-8.059 18-18S27.941 0 18 0zM2.05 19h3.983c.092 2.506.522 4.871 1.229 7H4.158c-1.207-2.083-1.95-4.459-2.108-7zM19 8V2.081c2.747.436 5.162 2.655 6.799 5.919H19zm7.651 2c.754 2.083 1.219 4.46 1.317 7H19v-7h7.651zM17 2.081V8h-6.799C11.837 4.736 14.253 2.517 17 2.081zM17 10v7H8.032c.098-2.54.563-4.917 1.317-7H17zM6.034 17H2.05c.158-2.54.901-4.917 2.107-7h3.104c-.705 2.129-1.135 4.495-1.227 7zm1.998 2H17v7H9.349c-.754-2.083-1.219-4.459-1.317-7zM17 28v5.919c-2.747-.437-5.163-2.655-6.799-5.919H17zm2 5.919V28h6.8c-1.637 3.264-4.053 5.482-6.8 5.919zM19 26v-7h8.969c-.099 2.541-.563 4.917-1.317 7H19zm10.967-7h3.982c-.157 2.541-.9 4.917-2.107 7h-3.104c.706-2.129 1.136-4.494 1.229-7zm0-2c-.093-2.505-.523-4.871-1.229-7h3.104c1.207 2.083 1.95 4.46 2.107 7h-3.982zm.512-9h-2.503c-.717-1.604-1.606-3.015-2.619-4.199C27.346 4.833 29.089 6.267 30.479 8zM10.643 3.801C9.629 4.985 8.74 6.396 8.023 8H5.521c1.39-1.733 3.133-3.166 5.122-4.199zM5.521 28h2.503c.716 1.604 1.605 3.015 2.619 4.198C8.654 31.166 6.911 29.733 5.521 28zm19.836 4.198c1.014-1.184 1.902-2.594 2.619-4.198h2.503c-1.39 1.733-3.133 3.166-5.122 4.198z"/></svg>'

function isSvgIcon(value?: string): boolean {
  return typeof value === 'string' && /^\s*<svg[\s>]/i.test(value)
}

/** Dashboard is exact (`/admin`); everything else matches nested routes too. */
function isActive(to: string, exact = false) {
  const path = route.path.replace(/\/$/, '') || '/'
  const target = to.replace(/\/$/, '') || '/'
  if (path === target) {
    return true
  }
  return !exact && path.startsWith(`${target}/`)
}

const groups = computed<MenuGroup[]>(() => {
  const collections = (runtimeConfig.public.katecms?.collections ?? {}) as Record<string, PublicCollectionNav>
  const collectionItems = Object.entries(collections).map(([slug, def]) => {
    const to = paths.collection(slug)
    return {
      key: `collection:${slug}`,
      label: namedLabel(def.labelLocales ?? def.labels, slug),
      to,
      icon: isSvgIcon(def.icon) ? def.icon! : COLLECTION_ICON,
      active: isActive(to),
    }
  })

  const dictionaries = (runtimeConfig.public.katecms?.dictionaries ?? {}) as Record<string, PublicDictionaryNav>
  const dictionaryItems = Object.entries(dictionaries).map(([slug, def]) => {
    const to = paths.dictionary(slug)
    return {
      key: `dictionary:${slug}`,
      label: namedLabel(def.labelLocales ?? def.labels, slug),
      to,
      icon: isSvgIcon(def.icon) ? def.icon! : DICTIONARY_ICON,
      active: isActive(to),
    }
  })

  const optionPages = (runtimeConfig.public.katecms?.options ?? {}) as Record<string, PublicOptionNav>
  const optionItems = Object.entries(optionPages).map(([slug, def]) => {
    const to = paths.option(slug)
    return {
      key: `option:${slug}`,
      label: tx(def.labelLocales ?? def.label) || slug,
      to,
      icon: isSvgIcon(def.icon) ? def.icon! : OPTIONS_ICON,
      active: isActive(to),
    }
  })

  const result: MenuGroup[] = [
    {
      key: 'overview',
      items: [
        {
          key: 'dashboard',
          label: t('Dashboard'),
          to: paths.admin,
          icon: DASHBOARD_ICON,
          active: isActive(paths.admin, true),
        },
      ],
    },
  ]

  if (collectionItems.length) {
    result.push({
      key: 'collections',
      label: t('Collections'),
      items: collectionItems,
    })
  }

  if (dictionaryItems.length) {
    result.push({
      key: 'dictionaries',
      label: t('Dictionaries'),
      items: dictionaryItems,
    })
  }

  if (optionItems.length) {
    result.push({
      key: 'options',
      label: t('Options'),
      items: optionItems,
    })
  }

  result.push({
    key: 'manage',
    label: t('Manage'),
    items: [
      {
        key: 'media',
        label: t('Media'),
        to: paths.media,
        icon: MEDIA_ICON,
        active: isActive(paths.media),
      },
      {
        key: 'users',
        label: t('Users'),
        to: paths.users,
        icon: USERS_ICON,
        active: isActive(paths.users),
      },
      ...(visibleAccess.value.has('options')
        ? [{
            key: 'settings',
            label: t('Settings'),
            to: paths.settings,
            icon: OPTIONS_ICON,
            active: isActive(paths.settings),
          }, ...(isMultilingualLocales(locales.value)
            ? [{
                key: 'translations',
                label: t('Translations'),
                to: paths.translations,
                icon: TRANSLATIONS_ICON,
                active: isActive(paths.translations),
              }]
            : [])]
        : []),
      ...extraMenu.value.flatMap((item) => {
        if (item.access && !visibleAccess.value.has(item.access)) {
          return []
        }
        return [{
          key: item.key,
          label: t(item.label),
          to: item.to,
          icon: item.icon || OPTIONS_ICON,
          active: isActive(item.to),
        }]
      }),
    ],
  })

  return result
})
</script>

<template>
  <div :class="rootClass">
    <div :class="`${rootClass}__wrap`">
      <div
        v-for="group in groups"
        :key="group.key"
        :class="`${rootClass}__group`"
      >
        <div
          v-if="group.label"
          :class="`${rootClass}__heading`"
        >
          {{ group.label }}
        </div>
        <NuxtLink
          v-for="item in group.items"
          :key="item.key"
          :to="item.to"
          :class="[`${rootClass}__link`, { 'is-active': item.active }]"
        >
          <span
            :class="`${rootClass}__icon`"
            aria-hidden="true"
            v-html="item.icon"
          />
          <span :class="`${rootClass}__label`">{{ item.label }}</span>
        </NuxtLink>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use "../../assets/styles" as *;

$root: '.katecms-menu';

@include katecms-wrapper {
  #{$root} {
    display: flex;
    flex-direction: column;
    background: $color-bg;

    &__wrap {
      flex-grow: 1;
      overflow: auto;
      display: flex;
      flex-direction: column;
      padding: math-rem(8);
      gap: math-rem(12);
    }

    &__group {
      display: flex;
      flex-direction: column;
      gap: math-rem(2);
    }

    &__heading {
      padding-block: math-rem(4);
      padding-inline: math-rem(10);
      font-size: math-rem(11);
      font-weight: 600;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: $color-muted;
    }

    &__link {
      display: flex;
      align-items: center;
      gap: math-rem(8);
      padding-block: math-rem(8);
      padding-inline: math-rem(10);
      border-radius: $border-radius-inter;
      color: $color-ink;
      text-decoration: none;
      font-size: math-rem(14);

      &:hover {
        background: $color-accent-wash;
      }

      &.is-active {
        background: $color-accent-wash;
        color: $color-accent;
        font-weight: 600;
      }
    }

    &__icon {
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      width: math-rem(18);
      height: math-rem(18);
      color: inherit;

      :deep(svg) {
        display: block;
        width: 100%;
        height: 100%;
        max-width: none;
      }
    }

    &__label {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
}
</style>
