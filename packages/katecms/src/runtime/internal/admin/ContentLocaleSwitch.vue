<script setup lang="ts">
import { computed } from 'vue'
import { useAdminI18n } from '../../composables/useAdminI18n'
import { useContentLocale } from '../../composables/useContentLocale'

const props = defineProps<{
  translations?: Array<{ locale: string, id?: number, status?: string }>
}>()

const emit = defineEmits<{
  add: [locale: string]
}>()

const { t } = useAdminI18n()
const { locales } = useContentLocale()

const existing = computed(() => new Set((props.translations ?? []).map(item => item.locale)))
const missing = computed(() =>
  locales.value.available.filter(entry => props.translations && !existing.value.has(entry.code)),
)
</script>

<template>
  <div
    v-if="locales.enabled && missing.length"
    class="katecms-content-locale"
  >
    <button
      v-for="item in missing"
      :key="`add-${item.code}`"
      type="button"
      @click="emit('add', item.code)"
    >
      {{ t('addTranslation') }}: {{ item.name }}
    </button>
  </div>
</template>
