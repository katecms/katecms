<script setup lang="ts">
import { computed } from 'vue'
import { useRuntimeConfig, useHead } from '#imports'
import { useCmsPaths } from '../../composables/useCmsPaths'
import type { PublicCollectionNav } from '../../utils/collections'
import type { PublicDictionaryNav } from '../../utils/dictionaries'
import type { PublicOptionNav } from '../../utils/options'
import { useConfigTranslations } from '../../composables/useConfigTranslations'
import { useAdminI18n } from '../../composables/useAdminI18n'

const { t } = useAdminI18n()
useHead({ title: () => t('dashboard') })

const rootClass = 'katecms-dashboard'
const paths = useCmsPaths()
const runtimeConfig = useRuntimeConfig()
const { namedLabel, tx } = useConfigTranslations()
const collections = computed(() => {
  const map = (runtimeConfig.public.katecms?.collections ?? {}) as Record<string, PublicCollectionNav>
  return Object.entries(map).map(([slug, def]) => ({
    slug,
    label: namedLabel(def.labelLocales ?? def.labels, slug),
  }))
})
const dictionaries = computed(() => {
  const map = (runtimeConfig.public.katecms?.dictionaries ?? {}) as Record<string, PublicDictionaryNav>
  return Object.entries(map).map(([slug, def]) => ({
    slug,
    label: namedLabel(def.labelLocales ?? def.labels, slug),
  }))
})
const optionPages = computed(() => {
  const map = (runtimeConfig.public.katecms?.options ?? {}) as Record<string, PublicOptionNav>
  return Object.entries(map).map(([slug, def]) => ({
    slug,
    label: tx(def.labelLocales ?? def.label) || slug,
  }))
})
</script>

<template>
  <div :class="rootClass">
    <KateCmsAdminHeader :title="t('dashboard')" />

    <div
      v-if="!collections.length"
      :class="`${rootClass}__empty`"
    >
      {{ t('No collections are defined in the CMS config.') }}
    </div>

    <div
      v-else
      :class="`${rootClass}__list`"
    >
      <div
        v-for="item in collections"
        :key="item.slug"
      >
        <NuxtLink
          :class="`${rootClass}__card`"
          :to="paths.collection(item.slug)"
        >
          <span :class="`${rootClass}__card-title`">{{ item.label }}</span>
          <span :class="`${rootClass}__card-meta`">{{ item.slug }}</span>
        </NuxtLink>
      </div>
    </div>

    <template v-if="dictionaries.length">
      <KateCmsAdminHeader :title="t('dictionaries')" />
      <div :class="`${rootClass}__list`">
        <div
          v-for="item in dictionaries"
          :key="item.slug"
        >
          <NuxtLink
            :class="`${rootClass}__card`"
            :to="paths.dictionary(item.slug)"
          >
            <span :class="`${rootClass}__card-title`">{{ item.label }}</span>
            <span :class="`${rootClass}__card-meta`">{{ item.slug }}</span>
          </NuxtLink>
        </div>
      </div>
    </template>

    <template v-if="optionPages.length">
      <KateCmsAdminHeader :title="t('options')" />
      <div :class="`${rootClass}__list`">
        <div
          v-for="item in optionPages"
          :key="item.slug"
        >
          <NuxtLink
            :class="`${rootClass}__card`"
            :to="paths.option(item.slug)"
          >
            <span :class="`${rootClass}__card-title`">{{ item.label }}</span>
            <span :class="`${rootClass}__card-meta`">{{ item.slug }}</span>
          </NuxtLink>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped lang="scss">
@use "../../assets/styles" as *;

$root: '.katecms-dashboard';

@include katecms-wrapper {
  #{$root} {
    display: flex;
    flex-direction: column;
    gap: math-rem(16);
    padding: math-rem(8);

    &__empty {
      margin: 0;
      color: $color-muted;
    }

    &__list {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(math-rem(220), 1fr));
      gap: math-rem(12);
    }

    &__card {
      display: flex;
      flex-direction: column;
      gap: math-rem(4);
      padding: math-rem(16);
      background: $color-surface;
      border: 1px solid $color-border;
      border-radius: $border-radius;
      text-decoration: none;
      color: inherit;
      box-shadow: $shadow-sm;

      &:hover {
        border-color: $color-accent;
      }

      &-title {
        font-weight: 600;
      }

      &-meta {
        font-size: math-rem(12);
        color: $color-muted;
      }
    }
  }
}
</style>
