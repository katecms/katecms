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
const TRANSLATIONS_ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 640"><path d="M192 64C209.7 64 224 78.3 224 96L224 128L352 128C369.7 128 384 142.3 384 160C384 177.7 369.7 192 352 192L342.4 192L334 215.1C317.6 260.3 292.9 301.6 261.8 337.1C276 345.9 290.8 353.7 306.2 360.6L356.6 383L418.8 243C423.9 231.4 435.4 224 448 224C460.6 224 472.1 231.4 477.2 243L605.2 531C612.4 547.2 605.1 566.1 589 573.2C572.9 580.3 553.9 573.1 546.8 557L526.8 512L369.3 512L349.3 557C342.1 573.2 323.2 580.4 307.1 573.2C291 566 283.7 547.1 290.9 531L330.7 441.5L280.3 419.1C257.3 408.9 235.3 396.7 214.5 382.7C193.2 399.9 169.9 414.9 145 427.4L110.3 444.6C94.5 452.5 75.3 446.1 67.4 430.3C59.5 414.5 65.9 395.3 81.7 387.4L116.2 370.1C132.5 361.9 148 352.4 162.6 341.8C148.8 329.1 135.8 315.4 123.7 300.9L113.6 288.7C102.3 275.1 104.1 254.9 117.7 243.6C131.3 232.3 151.5 234.1 162.8 247.7L173 259.9C184.5 273.8 197.1 286.7 210.4 298.6C237.9 268.2 259.6 232.5 273.9 193.2L274.4 192L64.1 192C46.3 192 32 177.7 32 160C32 142.3 46.3 128 64 128L160 128L160 96C160 78.3 174.3 64 192 64zM448 334.8L397.7 448L498.3 448L448 334.8z" fill="currentColor" /></svg>'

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
