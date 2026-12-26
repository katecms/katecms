<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from '#imports'
import SeoEditor from './SeoEditor.vue'

const route = useRoute()
const rootClass = 'katecms-seo-panel'
const entryId = computed(() => {
  const id = Number(route.params.id)
  return Number.isInteger(id) && id > 0 ? id : 0
})
</script>

<template>
  <div :class="rootClass">
    <div
      v-if="!entryId"
      :class="`${rootClass}__hint`"
    >
      Save the entry before editing its SEO.
    </div>
    <SeoEditor
      v-else
      :url="`/api/_katecms/seo/entries/${entryId}`"
    />
  </div>
</template>

<style scoped lang="scss">
@use "katecms/styles" as *;

$root: '.katecms-seo-panel';

#{$root} {
  display: flex;
  flex-direction: column;
  gap: math-rem(16);
  margin: 0;
  padding-block: 0;
  padding-inline: math-rem(8);

  &__hint {
    margin-block-start: 0;
    margin-inline: math-rem(16);
    margin-block-end: math-rem(12);
    color: $color-muted;
    font-size: math-rem(13);
  }
}
</style>
