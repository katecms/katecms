<script setup lang="ts">
import { computed } from 'vue'
import type { SelectChoice, SelectModelValue } from '@katecms/core'
import { useAdminI18n } from '../../composables/useAdminI18n'
import { useContentLocale } from '../../composables/useContentLocale'

const { t } = useAdminI18n()
const { locales, locale, setLocale } = useContentLocale()

const choices = computed<SelectChoice[]>(() =>
  locales.value.available.map(item => ({
    val: item.code,
    lbl: item.name,
    img: item.flag || undefined,
  })),
)

const selected = computed({
  get: () => locale.value,
  set: (value: SelectModelValue) => {
    if (typeof value === 'string' && value) {
      setLocale(value)
    }
  },
})
</script>

<template>
  <div
    v-if="locales.enabled"
    class="katecms-locale-switch"
  >
    <KateCmsUiSelect
      v-model="selected"
      :choices="choices"
      :aria-label="t('language')"
    />
  </div>
</template>
