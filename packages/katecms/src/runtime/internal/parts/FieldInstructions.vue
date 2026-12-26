<script setup lang="ts">
import type { Field } from '@katecms/core'
import { useConfigTranslations } from '../../composables/useConfigTranslations'

type FieldPresentation = Partial<Pick<
  Extract<Field, { type: 'text' }>,
  'instructions'
>>

withDefaults(defineProps<{
  field?: FieldPresentation
}>(), {
  field: () => ({}),
})

const rootClass = 'katecms-field-instructions'
const { tx } = useConfigTranslations()
</script>

<template>
  <div
    v-if="field?.instructions"
    :class="rootClass"
  >
    {{ tx(field.instructions) }}
  </div>
</template>

<style scoped lang="scss">
@use "../../assets/styles" as *;

$root: '.katecms-field-instructions';

#{$root} {
  margin: 0;
  font-size: math-rem(13);
  line-height: 1.4;
  color: $color-muted;
}
</style>
