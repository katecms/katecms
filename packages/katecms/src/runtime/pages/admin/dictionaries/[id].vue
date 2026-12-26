<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { $fetch, navigateTo, useHead, useRoute, useRuntimeConfig } from '#imports'
import { isMultilingualLocales } from '@katecms/core'
import { localizedPublicPath } from '../../../utils/public-url'
import { parseAuthError } from '../../../utils/auth-error'
import { dictionaryApi, dictionaryTermUrl } from '../../../utils/dictionaries'
import type {
  AdminDictionaryMeta,
  DictionaryTermFormModel,
  DictionaryTermResponse,
  ParentOption,
} from '../../../utils/dictionaries'
import { useCmsPaths } from '../../../composables/useCmsPaths'
import { useContentLocale } from '../../../composables/useContentLocale'
import { useAdminI18n } from '../../../composables/useAdminI18n'
import { useKateCmsTermPanels } from '../../../composables/useKateCmsExtensions'

const route = useRoute()
const paths = useCmsPaths()
const { t } = useAdminI18n()
const rootClass = 'katecms-dictionary-entry'
const formId = 'cms-dictionary-edit-form'

const dictionarySlug = computed(() => String(route.params.dictionary ?? ''))
const termId = computed(() => Number(route.params.id))

const dictionary = ref<AdminDictionaryMeta | null>(null)
const parents = ref<ParentOption[]>([])
const found = ref(false)
const loading = ref(true)
const saving = ref(false)
const error = ref<string | null>(null)
const canUpdate = ref(false)
const canDelete = ref(false)
const savedNoticeId = ref(0)
const translations = ref<Array<{ locale: string, id: number }>>([])
const { locale: contentLocale, locales, setLocale } = useContentLocale()
const showTranslationActions = computed(() => {
  if (!isMultilingualLocales(locales.value)) {
    return false
  }
  const existing = new Set(translations.value.map(item => item.locale))
  return locales.value.available.some(item => !existing.has(item.code))
})
const termLocale = ref('en')
const entryForm = ref<{ validateForSubmit: () => boolean } | null>(null)
const termPanels = useKateCmsTermPanels()

const slugPath = ref('')
const viewUrl = computed(() => dictionary.value
  ? localizedPublicPath(
      dictionaryTermUrl(dictionary.value, slugPath.value),
      termLocale.value,
      useRuntimeConfig().public.katecms?.locales,
    )
  : null)

const form = reactive<DictionaryTermFormModel>({
  title: '',
  slug: '',
  parentId: null,
  fields: {},
})

const pageTitle = computed(() => form.title.trim() || t('Edit term'))
useHead({ title: pageTitle })

function applyTerm(res: DictionaryTermResponse) {
  dictionary.value = res.dictionary
  parents.value = res.parents
  form.title = res.term.title
  form.slug = res.term.slug
  form.parentId = res.term.parentId
  slugPath.value = res.term.slugPath || res.term.slug
  form.fields = { ...(res.term.fields ?? {}) }
  canUpdate.value = res.canUpdate
  canDelete.value = res.canDelete
  if (res.translations) {
    translations.value = res.translations
  }
  termLocale.value = res.term.locale || (contentLocale.value === 'all' ? 'en' : contentLocale.value)
  if (contentLocale.value === 'all' && termLocale.value) {
    setLocale(termLocale.value)
  }
  found.value = true
}

async function addTranslation(locale: string) {
  const res = await $fetch<DictionaryTermResponse>(
    `${dictionaryApi(dictionarySlug.value, termId.value)}/translations`,
    { method: 'POST', body: { locale } },
  )
  setLocale(locale)
  await navigateTo(paths.dictionaryTerm(dictionarySlug.value, res.term.id))
}

async function load() {
  if (!Number.isInteger(termId.value) || termId.value <= 0) {
    await navigateTo(paths.dictionary(dictionarySlug.value))
    return
  }

  loading.value = true
  error.value = null
  found.value = false
  try {
    const res = await $fetch<DictionaryTermResponse>(
      dictionaryApi(dictionarySlug.value, termId.value),
    )
    applyTerm(res)
  }
  catch (err) {
    error.value = parseAuthError(err, t('Could not load the term.')).message
  }
  finally {
    loading.value = false
  }
}

async function submit() {
  if (saving.value || !dictionary.value || !canUpdate.value) {
    return
  }
  if (!entryForm.value?.validateForSubmit()) {
    return
  }
  saving.value = true
  error.value = null
  try {
    const res = await $fetch<DictionaryTermResponse>(
      dictionaryApi(dictionarySlug.value, termId.value),
      {
        method: 'PATCH',
        body: {
          title: form.title.trim(),
          slug: form.slug.trim(),
          fields: form.fields,
          parentId: form.parentId,
        },
      },
    )
    applyTerm(res)
    await nextTick()
    savedNoticeId.value += 1
  }
  catch (err) {
    error.value = parseAuthError(err, t('Could not save the term.')).message
  }
  finally {
    saving.value = false
  }
}

async function removeTerm() {
  if (!canDelete.value || saving.value) {
    return
  }
  if (!window.confirm(t('Delete “{name}”? Child terms will become top-level. This cannot be undone.', { name: form.title || t('this term') }))) {
    return
  }
  saving.value = true
  error.value = null
  try {
    await $fetch(dictionaryApi(dictionarySlug.value, termId.value), { method: 'DELETE' })
    await navigateTo(paths.dictionary(dictionarySlug.value))
  }
  catch (err) {
    error.value = parseAuthError(err, t('Could not delete the term.')).message
  }
  finally {
    saving.value = false
  }
}

onMounted(load)
watch([dictionarySlug, termId], load)
watch(contentLocale, (code) => {
  if (code === 'all') {
    return
  }
  const match = translations.value.find(item => item.locale === code)
  if (match && match.id !== termId.value) {
    void navigateTo(paths.dictionaryTerm(dictionarySlug.value, match.id))
  }
})
</script>

<template>
  <KateCmsUiNotice
    v-if="savedNoticeId"
    :key="savedNoticeId"
    placement="fixed"
    :message="t('Changes saved.')"
    @close="savedNoticeId = 0"
  />

  <div :class="rootClass">
    <KateCmsAdminHeader
      :title="pageTitle"
      :back-to="paths.dictionary(dictionarySlug)"
    >
      <KateCmsUiButton
        v-if="viewUrl"
        tag="a"
        variant="secondary"
        :link="{ url: viewUrl, title: t('View'), target: '_blank' }"
      >
        {{ t('View') }}
      </KateCmsUiButton>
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
      :message="error || t('Term not found.')"
      :closable="false"
    />

    <template v-if="found && dictionary">
      <div :class="[`${rootClass}__layout`, { 'has-sidebar': canDelete || showTranslationActions }]">
        <div :class="`${rootClass}__fields`">
          <KateCmsDictionaryTermForm
            ref="entryForm"
            :form-id="formId"
            :model-value="form"
            :dictionary="dictionary"
            :entry-key="termId"
            :parents="parents"
            :saving="saving"
            :error="error"
            :can-update="canUpdate"
            :show-submit="false"
            @update:model-value="(value: DictionaryTermFormModel) => Object.assign(form, value)"
            @submit="submit"
          />
          <component
            :is="panel"
            v-for="panel in termPanels"
            :key="panel"
          />
        </div>

        <aside
          v-if="canDelete || showTranslationActions"
          :class="`${rootClass}__sidebar`"
        >
          <KateCmsContentLocaleSwitch
            :translations="translations"
            @add="addTranslation"
          />
          <KateCmsUiButton
            v-if="canDelete"
            tag="button"
            type="button"
            :variant="['red', 'full']"
            :disabled="saving"
            @click="removeTerm"
          >
            {{ t('Delete') }}
          </KateCmsUiButton>
        </aside>
      </div>
    </template>
  </div>
</template>

<style scoped lang="scss">
@use "../../../assets/styles" as *;

$root: '.katecms-dictionary-entry';

@include katecms-wrapper {
  #{$root} {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    overflow: hidden;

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
      min-width: 0;
      min-height: 0;
      overflow: auto;
      padding-block-start: 0;
      padding-inline: math-rem(8);
      padding-block-end: math-rem(8);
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
  }
}
</style>
