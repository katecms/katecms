<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { $fetch, useHead, useRoute, useRuntimeConfig } from '#imports'
import { isMultilingualLocales } from '@katecms/core'
import { parseAuthError } from '../../../utils/auth-error'
import { optionApi } from '../../../utils/options'
import type { AdminOptionMeta, OptionPageResponse, PublicOptionNav } from '../../../utils/options'
import { useContentLocale } from '../../../composables/useContentLocale'
import { useAdminI18n } from '../../../composables/useAdminI18n'
import { useConfigTranslations } from '../../../composables/useConfigTranslations'

const route = useRoute()
const runtimeConfig = useRuntimeConfig()
const rootClass = 'katecms-options-page'
const formId = 'cms-options-form'

const pageSlug = computed(() => String(route.params.page ?? ''))

const page = ref<AdminOptionMeta | null>(null)
const found = ref(false)
const loading = ref(true)
const saving = ref(false)
const error = ref<string | null>(null)
const savedNoticeId = ref(0)
const canRead = ref(false)
const canUpdate = ref(false)
const translations = ref<Array<{ locale: string }>>([])
const { locale: contentLocale, locales, setLocale } = useContentLocale()
const showTranslationSidebar = computed(() => {
  if (!isMultilingualLocales(locales.value)) {
    return false
  }
  const existing = new Set(translations.value.map(item => item.locale))
  return locales.value.available.some(item => !existing.has(item.code))
})
const { t } = useAdminI18n()
const entryForm = ref<{ validateForSubmit: () => boolean } | null>(null)

const form = reactive<Record<string, unknown>>({})

const { tx } = useConfigTranslations()
const pageTitle = computed(() => {
  const map = (runtimeConfig.public.katecms?.options ?? {}) as Record<string, PublicOptionNav>
  const nav = map[pageSlug.value]
  return tx(nav?.labelLocales ?? nav?.label ?? page.value?.label) || page.value?.label || t('Options')
})
useHead({ title: pageTitle })

function applyPage(res: OptionPageResponse) {
  page.value = res.page
  canRead.value = res.canRead
  canUpdate.value = res.canUpdate
  translations.value = res.translations ?? []
  replaceForm(res.values ?? {})
  found.value = true
}

function replaceForm(next: Record<string, unknown>) {
  for (const key of Object.keys(form)) {
    Reflect.deleteProperty(form, key)
  }
  Object.assign(form, next)
}

async function load() {
  loading.value = true
  error.value = null
  found.value = false
  try {
    const res = await $fetch<OptionPageResponse>(optionApi(pageSlug.value))
    applyPage(res)
    if (!res.canRead) {
      found.value = false
      error.value = t('Insufficient permissions.')
    }
  }
  catch (err) {
    error.value = parseAuthError(err, t('Could not load the options.')).message
  }
  finally {
    loading.value = false
  }
}

async function submit() {
  if (saving.value || !page.value || !canUpdate.value) {
    return
  }
  if (!entryForm.value?.validateForSubmit()) {
    return
  }
  saving.value = true
  error.value = null
  try {
    const res = await $fetch<OptionPageResponse>(optionApi(pageSlug.value), {
      method: 'PATCH',
      body: { fields: { ...form } },
    })
    applyPage(res)
    await nextTick()
    savedNoticeId.value += 1
  }
  catch (err) {
    error.value = parseAuthError(err, t('Could not save the options.')).message
  }
  finally {
    saving.value = false
  }
}

onMounted(load)
watch([pageSlug, contentLocale], load)

async function addOptionTranslation(locale: string) {
  setLocale(locale)
  await $fetch(optionApi(pageSlug.value), {
    method: 'PATCH',
    query: { locale },
    body: { fields: { ...form } },
  })
  await load()
}
</script>

<template>
  <div :class="rootClass">
    <KateCmsAdminHeader :title="pageTitle">
      <KateCmsUiButton
        v-if="found && canUpdate"
        tag="button"
        type="submit"
        :form="formId"
        :disabled="saving"
      >
        {{ saving ? t('Saving…') : t('Save') }}
      </KateCmsUiButton>
    </KateCmsAdminHeader>

    <KateCmsUiNotice
      v-if="savedNoticeId"
      :key="savedNoticeId"
      placement="fixed"
      :message="t('Changes saved.')"
      @close="savedNoticeId = 0"
    />
    <KateCmsUiNotice
      v-if="loading"
      placement="static"
      variant="info"
      :message="t('Loading…')"
      :closable="false"
    />
    <KateCmsUiNotice
      v-else-if="!found"
      placement="static"
      variant="danger"
      :message="error || t('Options page not found.')"
      :closable="false"
    />

    <div
      v-else-if="page"
      :class="[`${rootClass}__layout`, { 'has-sidebar': showTranslationSidebar }]"
    >
      <div :class="`${rootClass}__fields`">
        <KateCmsOptionPageForm
          ref="entryForm"
          :form-id="formId"
          :page="page"
          :model-value="form"
          :saving="saving"
          :error="error"
          :can-update="canUpdate"
          @update:model-value="replaceForm"
          @submit="submit"
        />
      </div>
      <aside
        v-if="showTranslationSidebar"
        :class="`${rootClass}__sidebar`"
      >
        <KateCmsContentLocaleSwitch
          :translations="translations"
          @add="addOptionTranslation"
        />
      </aside>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use "../../../assets/styles" as *;

$root: '.katecms-options-page';

@include katecms-wrapper {
  #{$root} {
    display: flex;
    flex-direction: column;
    gap: math-rem(16);
    padding: 0;
    height: 100%;

    &__layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr);

      &.has-sidebar {
        grid-template-columns: minmax(0, 1fr) math-rem(350);
      }
      flex: 1;
      min-height: 0;

      @media (max-width: 1100px) {
        grid-template-columns: minmax(0, 1fr);
        overflow: auto;
      }
    }

    &__fields {
      padding-block-start: 0;
      padding-inline: math-rem(8);
      padding-block-end: math-rem(8);
      min-width: 0;
      min-height: 0;
      overflow: auto;
    }

    &__sidebar {
      display: flex;
      flex-direction: column;
      gap: math-rem(12);
      min-width: 0;
      min-height: 0;
      overflow: auto;
      padding: math-rem(16);
      background: $color-bg;
      border-inline-start: 1px solid $color-border;
    }

    :deep(.katecms-admin-header) {
      padding: math-rem(8);
    }
  }
}
</style>
