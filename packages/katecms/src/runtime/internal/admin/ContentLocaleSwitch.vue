<script setup lang="ts">
import { computed } from 'vue'
import { isMultilingualLocales } from '@katecms/core'
import { useAdminI18n } from '../../composables/useAdminI18n'
import { useConfigTranslations } from '../../composables/useConfigTranslations'
import { useContentLocale } from '../../composables/useContentLocale'

const props = defineProps<{
  translations?: Array<{ locale: string, id?: number, status?: string }>
}>()

const emit = defineEmits<{
  add: [locale: string]
}>()

const { t } = useAdminI18n()
const { tx } = useConfigTranslations()
const { locales } = useContentLocale()

const existing = computed(() => new Set((props.translations ?? []).map(item => item.locale)))
const missing = computed(() =>
  locales.value.available.filter(entry => props.translations && !existing.value.has(entry.code)),
)
</script>

<template>
  <div
    v-if="isMultilingualLocales(locales) && missing.length"
    class="katecms-content-locale"
  >
    <KateCmsUiButton
      v-for="item in missing"
      :key="`add-${item.code}`"
      tag="button"
      type="button"
      :variant="['secondary', 'full']"
      @click="emit('add', item.code)"
    >
      {{ t('Add translation') }}: {{ tx(item.name) }}
    </KateCmsUiButton>
  </div>
</template>

<style scoped lang="scss">
@use "../../assets/styles" as *;

.katecms-content-locale {
  display: flex;
  flex-direction: column;
  gap: math-rem(8);
}
</style>
