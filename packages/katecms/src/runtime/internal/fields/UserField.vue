<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  encodeUserFieldValue,
  filterUsersByRole,
  isImageMedia,
  isUserFieldValue,
  userFieldId,
} from '@katecms/core'
import type { Field, SelectChoice, SelectModelValue, UserFieldValue } from '@katecms/core'
import { useAdminI18n } from '../../composables/useAdminI18n'
import { useConfigTranslations } from '../../composables/useConfigTranslations'

type UserFieldConfig = Extract<Field, { type: 'user' }>

const props = withDefaults(defineProps<{
  fieldKey: string
  field?: UserFieldConfig
}>(), {
  field: () => ({ type: 'user', label: '' }),
})

const model = defineModel<unknown>()

const rootClass = 'katecms-user-field'
const { t } = useAdminI18n()
const { tx } = useConfigTranslations()

function usersFromModel(value: unknown): UserFieldValue[] {
  const items = Array.isArray(value) ? value : value != null && value !== '' ? [value] : []
  return items.filter(isUserFieldValue)
}

const users = ref<UserFieldValue[]>(usersFromModel(model.value))
const loading = ref(false)
const loadError = ref<string | null>(null)

const filteredUsers = computed(() => filterUsersByRole(users.value, props.field?.role))

function userLabel(user: UserFieldValue): string {
  const name = user.name?.trim()
  return name ? `${name} (${user.email})` : user.email
}

function avatarUrl(user: UserFieldValue): string | undefined {
  const avatar = user.avatar
  return avatar && isImageMedia(avatar) ? avatar.url : undefined
}

const selectChoices = computed<SelectChoice[]>(() => filteredUsers.value.map(user => ({
  val: user.id,
  lbl: userLabel(user),
  img: avatarUrl(user),
})))

const showOptionImages = computed(() => selectChoices.value.some(choice => 'img' in choice && choice.img))

function findUser(id: string): UserFieldValue | undefined {
  if (!id) {
    return undefined
  }
  return filteredUsers.value.find(user => String(user.id) === id)
    ?? users.value.find(user => String(user.id) === id)
}

function emptyValue(): unknown {
  if (props.field?.multiple) {
    return []
  }
  return props.field?.allowNull ? null : ''
}

const selected = computed<SelectModelValue>({
  get() {
    if (props.field?.multiple) {
      return Array.isArray(model.value) ? model.value.map(userFieldId).filter(Boolean) : []
    }
    return userFieldId(model.value)
  },
  set(raw) {
    if (props.field?.multiple) {
      const ids = Array.isArray(raw) ? raw.map(id => String(id)) : []
      model.value = ids
        .map(id => findUser(id))
        .filter((user): user is UserFieldValue => !!user)
        .map(user => encodeUserFieldValue(user, props.field?.returnFormat))
      return
    }
    if (raw === '' || raw == null) {
      model.value = emptyValue()
      return
    }
    const user = findUser(String(raw))
    model.value = user ? encodeUserFieldValue(user, props.field?.returnFormat) : emptyValue()
  },
})

const placeholder = computed(() => {
  if (props.field?.multiple) {
    return t('Select users')
  }
  if (props.field?.allowNull || !props.field?.required) {
    return t('Select user')
  }
  return ''
})

function mergeUsers(fetched: UserFieldValue[]) {
  const byId = new Map(fetched.map(user => [user.id, user]))
  for (const existing of users.value) {
    if (!byId.has(existing.id)) {
      byId.set(existing.id, existing)
    }
  }
  users.value = [...byId.values()]
}

function syncModel() {
  if (props.field?.multiple) {
    const ids = Array.isArray(model.value) ? model.value.map(userFieldId).filter(Boolean) : []
    const next = ids
      .map(id => findUser(id))
      .filter((user): user is UserFieldValue => !!user)
    if (next.length !== ids.length) {
      model.value = next.map(user => encodeUserFieldValue(user, props.field?.returnFormat))
    }
    return
  }

  const id = userFieldId(model.value)
  if (!id && props.field?.allowNull && (model.value === undefined || model.value === '')) {
    model.value = null
  }
}

async function loadUsers() {
  loading.value = true
  loadError.value = null
  try {
    const res = await $fetch<{ users: UserFieldValue[] }>('/api/_katecms/users')
    mergeUsers(res.users)
  }
  catch {
    loadError.value = t('Could not load users.')
  }
  finally {
    loading.value = false
  }
}

onMounted(async () => {
  await loadUsers()
  syncModel()
})
</script>

<template>
  <KateCmsFieldWrapper
    :field-key="fieldKey"
    :field="field"
    :class="rootClass"
  >
    <div
      v-if="loadError"
      :class="`${rootClass}__error`"
    >
      {{ loadError }}
    </div>
    <KateCmsUiSelect
      :id="fieldKey"
      v-model="selected"
      :name="fieldKey"
      :choices="selectChoices"
      :placeholder="placeholder"
      :multiple="field?.multiple || false"
      :required="field?.required || false"
      :disabled="loading"
      search
      search-clearable
      :search-placeholder="t('Search users')"
      :selected-opt-clearable="!!field?.allowNull"
      :selected-opt-image="showOptionImages"
      :option-icon="showOptionImages"
      :no-results-text="t('No users found')"
      :aria-label="tx(field?.label) || fieldKey"
    />
  </KateCmsFieldWrapper>
</template>

<style scoped lang="scss">
@use "../../assets/styles" as *;

$root: '.katecms-user-field';

#{$root} {
  &__error {
    margin-block-start: 0;
    margin-inline: 0;
    margin-block-end: math-rem(8);
    color: $color-danger;
    font-size: math-rem(13);
  }

  :deep(.katecms-select__option > span) {
    white-space: nowrap;
    text-overflow: ellipsis;
  }
}
</style>
