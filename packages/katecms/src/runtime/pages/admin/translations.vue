<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { $fetch, navigateTo, useHead } from '#imports'
import { isMultilingualLocales } from '@katecms/core'
import type { TranslationCatalog, TranslatableText } from '@katecms/core'
import { parseAuthError } from '../../utils/auth-error'
import { useAdminI18n } from '../../composables/useAdminI18n'
import { useContentLocale } from '../../composables/useContentLocale'
import { useConfigTranslations } from '../../composables/useConfigTranslations'
import { useCmsPaths } from '../../composables/useCmsPaths'

const { t } = useAdminI18n()
const { locales } = useContentLocale()
const { refresh: refreshCatalog, tx } = useConfigTranslations()
const paths = useCmsPaths()
const rootClass = 'katecms-translations'

useHead({ title: () => t('Translations') })

const sources = ref<TranslatableText[]>([])
const drafts = ref<Record<string, string>>({})
const loading = ref(true)
const saving = ref(false)
const error = ref('')
const saved = ref(false)

const languages = computed(() => locales.value.available)

const groups = computed(() => {
  const map = new Map<string, TranslatableText[]>()
  for (const source of sources.value) {
    const list = map.get(source.domain) ?? []
    list.push(source)
    map.set(source.domain, list)
  }
  return [...map.entries()].map(([domain, items]) => ({ domain, items }))
})

function draftKey(locale: string, item: TranslatableText): string {
  return `${locale}\0${item.domain}\0${item.text}`
}

async function load() {
  loading.value = true
  error.value = ''
  saved.value = false
  try {
    const res = await $fetch<{
      sources: TranslatableText[]
      catalogs: Record<string, TranslationCatalog>
    }>('/api/_katecms/translations')
    sources.value = res.sources ?? []
    const next: Record<string, string> = {}
    for (const language of languages.value) {
      const catalog = res.catalogs?.[language.code] ?? {}
      for (const source of sources.value) {
        next[draftKey(language.code, source)] = catalog[source.domain]?.[source.text] ?? ''
      }
    }
    drafts.value = next
  }
  catch (err) {
    error.value = parseAuthError(err, t('Could not load translations.')).message
  }
  finally {
    loading.value = false
  }
}

async function save() {
  saving.value = true
  error.value = ''
  saved.value = false
  try {
    await $fetch('/api/_katecms/translations', {
      method: 'PATCH',
      body: {
        items: languages.value.flatMap(language =>
          sources.value.map(source => ({
            domain: source.domain,
            locale: language.code,
            msgid: source.text,
            msgstr: drafts.value[draftKey(language.code, source)] ?? '',
          })),
        ),
      },
    })
    saved.value = true
    await refreshCatalog()
  }
  catch (err) {
    error.value = parseAuthError(err, t('Could not save translations.')).message
  }
  finally {
    saving.value = false
  }
}

onMounted(() => {
  if (!isMultilingualLocales(locales.value)) {
    void navigateTo(paths.admin)
    return
  }
  void load()
})
</script>

<template>
  <div :class="rootClass">
    <KateCmsAdminHeader :title="t('Translations')">
      <KateCmsUiButton
        tag="button"
        :disabled="saving || loading"
        @click="save"
      >
        {{ saving ? t('Saving…') : t('Save') }}
      </KateCmsUiButton>
    </KateCmsAdminHeader>

    <KateCmsUiNotice
      v-if="loading"
      placement="static"
      variant="info"
      :message="t('Loading…')"
      :closable="false"
    />
    <KateCmsUiNotice
      v-else-if="error"
      placement="static"
      variant="danger"
      :message="error"
      @close="error = ''"
    />
    <KateCmsUiNotice
      v-else-if="saved"
      placement="fixed"
      variant="success"
      :message="t('Translations saved.')"
      @close="saved = false"
    />
    <KateCmsUiNotice
      v-else-if="!sources.length"
      placement="static"
      variant="info"
      :message="t('No translatable strings in the config.')"
      :closable="false"
    />

    <div :class="`${rootClass}__wrap`">
      <div
        v-for="group in groups"
        :key="group.domain"
        :class="`${rootClass}__group`"
      >
        <div :class="`${rootClass}__title`">
          {{ group.domain }}
        </div>
        <div
          :class="`${rootClass}__table`"
          role="table"
          :aria-label="group.domain"
        >
          <div
            :class="[`${rootClass}__row`, `${rootClass}__row--head`]"
            role="row"
          >
            <span role="columnheader">{{ t('Source') }}</span>
            <span
              v-for="language in languages"
              :key="language.code"
              role="columnheader"
            >
              {{ tx(language.name) }}
            </span>
          </div>
          <div
            v-for="item in group.items"
            :key="draftKey('source', item)"
            :class="`${rootClass}__row`"
            role="row"
          >
            <span role="cell">{{ item.text }}</span>
            <div
              v-for="language in languages"
              :key="`${language.code}-${draftKey(language.code, item)}`"
              role="cell"
            >
              <KateCmsInputControl
                v-model="drafts[draftKey(language.code, item)]"
                :field-key="`translation-${language.code}-${group.domain}-${item.text}`"
                :field="{ placeholder: item.text }"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use "../../assets/styles" as *;

$root: '.katecms-translations';

@include katecms-wrapper {
  #{$root} {
    display: flex;
    flex-direction: column;
    gap: math-rem(16);
    padding-block: 0;
    padding-inline: math-rem(8);
    min-height: 0;
    overflow: hidden;

    &__title {
      font-size: math-rem(18);
      margin-block-end: math-rem(5);
      font-weight: 600;
    }

    &__wrap {
      flex: 1;
      min-height: 0;
      overflow-x: hidden;
      overflow-y: auto;
      padding-block-end: math-rem(8);
      display: flex;
      flex-direction: column;
      gap: math-rem(16);
    }

    &__group {
      display: flex;
      flex-direction: column;
      gap: math-rem(8);
    }

    &__table {
      display: flex;
      flex-direction: column;
      overflow-x: auto;
      background: $color-surface;
      border: 1px solid $color-border;
      border-radius: $border-radius;
    }

    &__row {
      display: grid;
      grid-template-columns: minmax(8rem, 14rem) repeat(v-bind('languages.length'), minmax(12rem, 1fr));
      gap: math-rem(12);
      align-items: center;
      min-width: min-content;
      padding-block: math-rem(10);
      padding-inline: math-rem(14);
      border-block-end: 1px solid $color-border;

      &:last-child {
        border-block-end: none;
      }

      &--head {
        background: $color-bg;
        font-size: math-rem(12);
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.03em;
        color: $color-muted;
      }
    }
  }
}
</style>
