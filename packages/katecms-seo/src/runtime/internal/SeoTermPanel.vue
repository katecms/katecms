<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from '#imports'
import SeoEditor from './SeoEditor.vue'

const route = useRoute()
const rootClass = 'katecms-seo-panel'
const termId = computed(() => {
  const id = Number(route.params.id)
  return Number.isInteger(id) && id > 0 ? id : 0
})
</script>

<template>
  <div :class="rootClass">
    <div :class="`${rootClass}__title`">
      SEO
    </div>
    <div
      v-if="!termId"
      :class="`${rootClass}__hint`"
    >
      Save the term before editing its SEO.
    </div>
    <SeoEditor
      v-else
      :url="`/api/_katecms/seo/terms/${termId}`"
      :padded="false"
    />
  </div>
</template>

<style scoped lang="scss">
@use "katecms/styles" as *;

$root: '.katecms-seo-panel';

#{$root} {
  margin-block-start: math-rem(20);
  margin-inline: 0;
  margin-block-end: 0;
  padding-block-start: math-rem(20);
  padding-inline: 0;
  padding-block-end: 0;
  border-block-start: 1px solid $color-border;

  &__title {
    padding-block-start: 0;
    padding-inline: 0;
    padding-block-end: math-rem(12);
    font-size: math-rem(12);
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: #6b7280;
  }

  &__hint {
    margin-block-start: 0;
    margin-inline: 0;
    margin-block-end: math-rem(12);
    color: $color-muted;
    font-size: math-rem(13);
  }
}
</style>
