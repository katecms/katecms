<script setup lang="ts">
import { ref, watch } from 'vue'

const rootClass = 'katecms-option-accordion'


const props = defineProps<{
  title: string
  enabled?: boolean
  plain?: boolean
}>()

const emit = defineEmits<{
  'update:enabled': [value: boolean]
}>()

const open = ref(props.plain ? false : props.enabled)

watch(() => props.enabled, (value) => {
  if (props.plain) {
    return
  }
  open.value = value
})

function onCheck(event: Event) {
  const checked = event.target instanceof HTMLInputElement && event.target.checked
  emit('update:enabled', checked)
  open.value = checked
}

function toggle() {
  if (!props.plain && !props.enabled) {
    return
  }
  open.value = !open.value
}
</script>

<template>
  <div
    :class="[rootClass, { 'is-on': plain || enabled, 'is-open': (plain || enabled) && open }]"
  >
    <div :class="`${rootClass}__bar`">
      <input
        v-if="!plain"
        :class="`${rootClass}__check`"
        type="checkbox"
        :checked="enabled"
        :aria-label="title"
        @change="onCheck"
      >
      <button
        type="button"
        :class="`${rootClass}__toggle`"
        :disabled="!plain && !enabled"
        :aria-expanded="(plain || enabled) && open"
        @click="toggle"
      >
        <span>{{ title }}</span>
        <span :class="`${rootClass}__chevron`" />
      </button>
    </div>
    <div
      v-if="(plain || enabled) && open"
      :class="`${rootClass}__body`"
    >
      <slot />
    </div>
  </div>
</template>

<style scoped lang="scss">
@use "katecms/styles" as *;
$root: '.katecms-option-accordion';


#{$root} {
  border: 1px solid $color-border;
  border-radius: $border-radius;
  background: $color-bg;

  &.is-on {
    background: $color-surface;
  }

  &.is-open {
    box-shadow: inset 3px 0 0 $color-accent;
  }

  &__bar {
    display: flex;
    align-items: center;
    gap: math-rem(8);
    min-height: math-rem(40);
    padding-block-start: 0;
    padding-inline-end: math-rem(10);
    padding-block-end: 0;
    padding-inline-start: math-rem(12);
  }

  &__check {
    flex: 0 0 auto;
    margin: 0;
  }

  &__toggle {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: math-rem(8);
    flex: 1;
    min-width: 0;
    padding-block: math-rem(8);
    padding-inline: 0;
    border: 0;
    background: transparent;
    color: $color-ink;
    font: inherit;
    font-size: math-rem(13);
    font-weight: 600;
    text-align: start;
    cursor: pointer;

    &:disabled {
      color: $color-muted;
      cursor: default;
    }
  }

  &__chevron {
    flex-shrink: 0;
    width: 8px;
    height: 8px;
    border-inline-end: 2px solid $color-muted;
    border-block-end: 2px solid $color-muted;
    transform: rotate(45deg);
    transition: transform 0.15s ease;
  }
  &.is-open {
    #{$root}__chevron {
      transform: rotate(-135deg);
    }
  }

  &__body {
    display: flex;
    flex-direction: column;
    gap: math-rem(10);
    padding-block-start: 0;
    padding-inline: math-rem(12);
    padding-block-end: math-rem(12);
    border-block-start: 1px solid $color-border;
  }
}
</style>
