<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { $fetch, useHead } from '#imports'
import type { SelectChoice, SelectModelValue } from '@katecms/core'
import { parseAuthError } from '../../utils/auth-error'
import { useAdminI18n } from '../../composables/useAdminI18n'
import { useContentLocale } from '../../composables/useContentLocale'

const { t } = useAdminI18n()
const { editorLocale } = useContentLocale()
useHead({ title: () => t('Settings') })

const rootClass = 'katecms-settings'

interface HomepageGroup {
  slug: string
  label: string
  entries: Array<{ id: number, title: string }>
}

interface SettingsPayload {
  canRead: boolean
  canUpdate: boolean
  groups: HomepageGroup[]
  homepage: { collection: string, id: number } | null
}

const loading = ref(true)
const saving = ref(false)
const error = ref('')
const saved = ref(false)
const canRead = ref(true)
const canUpdate = ref(false)
const groups = ref<HomepageGroup[]>([])
const homepage = ref<SelectModelValue>('')

function choiceValue(collection: string, id: number): string {
  return `${encodeURIComponent(collection)}:${id}`
}

function parseChoice(value: SelectModelValue): { collection: string, id: number } | null {
  if (typeof value !== 'string' || !value) {
    return null
  }
  const split = value.lastIndexOf(':')
  if (split <= 0) {
    return null
  }
  const collection = decodeURIComponent(value.slice(0, split))
  const id = Number(value.slice(split + 1))
  if (!collection || !Number.isInteger(id) || id <= 0) {
    return null
  }
  return { collection, id }
}

const choices = computed<SelectChoice[]>(() => groups.value.map(group => ({
  type: 'group' as const,
  title: group.label,
  childs: group.entries.map(entry => ({
    val: choiceValue(group.slug, entry.id),
    lbl: entry.title,
  })),
})))

const homepageField = computed(() => ({
  type: 'select' as const,
  label: t('Homepage'),
  choices: choices.value,
  placeholder: t('None'),
  allowNull: true,
  clearable: true,
  search: true,
  searchPlaceholder: t('Search entries'),
  instructions: t('The site root for this language shows this published entry. Links to it open the site root. Entries are grouped by collection. Only collections with public access are listed. Switch the language in the header to choose the homepage for another language.'),
}))

async function load() {
  loading.value = true
  error.value = ''
  saved.value = false
  try {
    const res = await $fetch<SettingsPayload>('/api/_katecms/settings', {
      query: { locale: editorLocale.value },
    })
    canRead.value = res.canRead
    canUpdate.value = res.canUpdate
    groups.value = res.groups
    homepage.value = res.homepage
      ? choiceValue(res.homepage.collection, res.homepage.id)
      : ''
  }
  catch (err) {
    error.value = parseAuthError(err, t('Could not load settings.')).message
  }
  finally {
    loading.value = false
  }
}

onMounted(load)
watch(editorLocale, load)

async function save() {
  if (!canUpdate.value || saving.value) {
    return
  }
  saving.value = true
  error.value = ''
  saved.value = false
  try {
    const choice = parseChoice(homepage.value)
    await $fetch('/api/_katecms/settings', {
      method: 'PATCH',
      query: { locale: editorLocale.value },
      body: choice
        ? { collection: choice.collection, id: choice.id }
        : { collection: null, id: null },
    })
    saved.value = true
  }
  catch (err) {
    error.value = parseAuthError(err, t('Could not save settings.')).message
  }
  finally {
    saving.value = false
  }
}
</script>

<template>
  <div :class="rootClass">
    <KateCmsAdminHeader :title="t('Settings')">
      <KateCmsUiButton
        v-if="canUpdate"
        tag="button"
        type="button"
        :disabled="saving || loading"
        @click="save"
      >
        {{ saving ? t('Saving…') : t('Save') }}
      </KateCmsUiButton>
    </KateCmsAdminHeader>

    <KateCmsUiNotice
      v-if="saved"
      placement="fixed"
      :message="t('Changes saved.')"
      @close="saved = false"
    />
    <KateCmsUiNotice
      v-if="loading"
      placement="static"
      variant="info"
      :message="t('Loading…')"
      :closable="false"
    />
    <KateCmsUiNotice
      v-else-if="!canRead"
      placement="static"
      variant="danger"
      :message="t('Insufficient permissions.')"
      :closable="false"
    />
    <KateCmsUiNotice
      v-else-if="error"
      placement="static"
      variant="danger"
      :message="error"
      :closable="false"
    />

    <form
      v-if="!loading && canRead"
      :class="`${rootClass}__form`"
      @submit.prevent="save"
    >
      <div :class="`${rootClass}__field`">
        <KateCmsSelectField
          v-model="homepage"
          field-key="katecms-homepage"
          :field="homepageField"
          :disabled="!canUpdate"
        />
      </div>
    </form>
  </div>
</template>

<style scoped lang="scss">
@use "../../assets/styles" as *;

$root: '.katecms-settings';

@include katecms-wrapper {
  #{$root} {
    display: flex;
    flex-direction: column;
    gap: math-rem(16);
    padding-block-start: 0;
    padding-inline: math-rem(8);
    padding-block-end: math-rem(8);

    &__form {
      display: flex;
      flex-direction: column;
      gap: math-rem(16);
      max-width: math-rem(420);
    }

    &__field {
      display: flex;
      flex-direction: column;
      gap: math-rem(6);
      font-size: math-rem(14);
    }
  }
}
</style>
