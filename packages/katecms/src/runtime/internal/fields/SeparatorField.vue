<script setup lang="ts">
import { computed } from 'vue'
import type { Field } from '@katecms/core'
import { useConfigTranslations } from '../../composables/useConfigTranslations'

type SeparatorFieldConfig = Extract<Field, { type: 'separator' }>

const props = withDefaults(defineProps<{
  fieldKey: string
  field?: SeparatorFieldConfig
}>(), {
  field: () => ({ type: 'separator' }),
})

const rootClass = 'katecms-separator-field'
const { tx } = useConfigTranslations()
const label = computed(() => tx(props.field?.label))
</script>

<template>
  <div
    :class="rootClass"
    role="separator"
    :aria-label="label || undefined"
  >
    <template v-if="label">
      <span
        :class="`${rootClass}__line`"
        aria-hidden="true"
      />
      <span :class="`${rootClass}__label`">{{ label }}</span>
      <span
        :class="`${rootClass}__line`"
        aria-hidden="true"
      />
    </template>
    <span
      v-else
      :class="`${rootClass}__hr`"
    />
  </div>
</template>

<style scoped lang="scss">
@use "../../assets/styles" as *;

$root: '.katecms-separator-field';

#{$root} {
  display: flex;
  align-items: center;
  gap: math-rem(12);
  width: 100%;
  margin-block: math-rem(10);
  margin-inline: 0;

  &__label {
    flex-shrink: 0;
    font-size: math-rem(17);
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: $color-ink;
    white-space: nowrap;
  }

  &__line {
    flex: 1 1 auto;
    height: 4px;
    background-color: $color-accent;
  }

  &__hr {
    display: block;
    flex: 1 1 auto;
    width: 100%;
    height: 4px;
    margin: 0;
    background-color: $color-accent;
  }
}
</style>
