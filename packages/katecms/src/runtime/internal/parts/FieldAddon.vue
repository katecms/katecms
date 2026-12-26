<script setup lang="ts">
import type { Field } from '@katecms/core'
import { useConfigTranslations } from '../../composables/useConfigTranslations'

type AddonField = Partial<Pick<
  Extract<Field, { type: 'text' }>,
  'prepend' | 'append'
>>

withDefaults(defineProps<{
  field?: AddonField
  position?: 'prepend' | 'append'
}>(), {
  field: () => ({}),
  position: 'prepend',
})

const rootClass = 'katecms-field-addon'
const { tx } = useConfigTranslations()
</script>

<template>
  <div
    v-if="field?.[position]"
    :class="[
      rootClass,
      `${rootClass}--${position}`,
    ]"
  >
    {{ tx(field[position]) }}
  </div>
</template>

<style scoped lang="scss">
@use "../../assets/styles" as *;

$root: '.katecms-field-addon';

#{$root} {
  display: flex;
  align-items: center;
  flex: 0 0 auto;
  width: auto;
  max-width: 100%;
  padding-block: 0;
  padding-inline: math-rem(12);
  background-color: $color-bg;
  border: 1px solid $color-border;
  color: $color-muted;
  font-size: math-rem(14);
  white-space: nowrap;

  &--prepend {
    border-inline-end: 0;
    border-start-start-radius: $border-radius-inter;
    border-start-end-radius: 0;
    border-end-end-radius: 0;
    border-end-start-radius: $border-radius-inter;
  }

  &--append {
    border-inline-start: 0;
    border-start-start-radius: 0;
    border-start-end-radius: $border-radius-inter;
    border-end-end-radius: $border-radius-inter;
    border-end-start-radius: 0;
  }
}
</style>
