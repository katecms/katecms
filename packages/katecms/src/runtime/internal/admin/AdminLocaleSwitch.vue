<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from '#imports'
import { ALL_CONTENT_LOCALES, isMultilingualLocales } from '@katecms/core'
import type { SelectChoice, SelectModelValue } from '@katecms/core'
import { useAdminI18n } from '../../composables/useAdminI18n'
import { useCmsPaths } from '../../composables/useCmsPaths'
import { useConfigTranslations } from '../../composables/useConfigTranslations'
import { useContentLocale } from '../../composables/useContentLocale'
import { bundledFlagUrl } from '../../utils/locale-flags'

const ALL_LANGUAGES_ICON = '/_katecms/globe.svg'

const { t } = useAdminI18n()
const { tx } = useConfigTranslations()
const route = useRoute()
const paths = useCmsPaths()
const { locales, locale, editorLocale, setLocale } = useContentLocale()

const editorScreen = computed(() => {
  const path = route.path.replace(/\/+$/, '') || '/'
  if (path === paths.media) {
    return false
  }
  if (path.startsWith(`${paths.admin}/options/`)) {
    return true
  }
  if (path === paths.settings) {
    return true
  }
  const collectionCreate = new RegExp(`^${paths.admin}/collections/[^/]+/create$`)
  const collectionEntry = new RegExp(`^${paths.admin}/collections/[^/]+/\\d+$`)
  const dictionaryTerm = new RegExp(`^${paths.admin}/dictionaries/[^/]+/\\d+$`)
  return collectionCreate.test(path) || collectionEntry.test(path) || dictionaryTerm.test(path)
})

const choices = computed<SelectChoice[]>(() => {
  const items = locales.value.available.map(item => ({
    val: item.code,
    lbl: tx(item.name),
    img: bundledFlagUrl(item.locale, item.code, item.flag) || undefined,
  }))
  if (editorScreen.value) {
    return items
  }
  return [
    { val: ALL_CONTENT_LOCALES, lbl: t('All languages'), img: ALL_LANGUAGES_ICON },
    ...items,
  ]
})

const selected = computed({
  get: () => editorScreen.value ? editorLocale.value : locale.value,
  set: (value: SelectModelValue) => {
    if (typeof value === 'string' && value) {
      setLocale(value)
    }
  },
})
</script>

<template>
  <div
    v-if="isMultilingualLocales(locales)"
    class="katecms-locale-switch"
  >
    <KateCmsUiSelect
      v-model="selected"
      :choices="choices"
      selected-opt-image
      option-icon
      :aria-label="t('Language')"
    />
  </div>
</template>

<style scoped lang="scss">
@use "../../assets/styles" as *;

.katecms-locale-switch {
  min-width: math-rem(180);

  :deep(img[src*='globe.svg']) {
    background-color: transparent;
    object-fit: contain;
  }
}
</style>
