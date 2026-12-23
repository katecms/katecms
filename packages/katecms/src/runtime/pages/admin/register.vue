<script setup lang="ts">
import { computed, ref } from 'vue'
import { $fetch, navigateTo, useHead } from '#imports'
import { parseAuthError } from '../../utils/auth-error'
import { useAuth } from '../../composables/useAuth'
import { useAuthCooldown } from '../../composables/useAuthCooldown'
import { useCmsPaths } from '../../composables/useCmsPaths'
import { useAdminI18n } from '../../composables/useAdminI18n'
import { ADMIN_UI_LOCALES } from '@katecms/core'

const rootClass = 'katecms-auth'


const { authState } = useAuth()
const isFirstUser = computed(() => authState.value?.hasUsers === false)
const { t, locale } = useAdminI18n()

useHead({
  bodyAttrs: {
    id: 'katecms-body',
  },
  title: () => isFirstUser.value ? t('createOwner') : t('register'),
})

const paths = useCmsPaths()
const { remainingSec, locked, start: startCooldown } = useAuthCooldown()
const emailField = computed(() => ({ label: t('email'), required: true }))
const passwordField = computed(() => ({ type: 'password' as const, label: t('password'), required: true }))
const passwordConfirmField = computed(() => ({ type: 'password' as const, label: t('confirmPassword'), required: true }))
const chosenLocale = ref(locale.value)
const email = ref('')
const password = ref('')
const passwordConfirm = ref('')
const loading = ref(false)
const error = ref<string | null>(null)

const canSubmit = computed(() =>
  !loading.value
  && !locked.value
  && email.value.trim().length > 0
  && password.value.length > 0
  && passwordConfirm.value.length > 0,
)

const submitLabel = computed(() => {
  if (loading.value) {
    return t('Creating…')
  }
  if (locked.value) {
    return t('Wait {count} sec.', { count: remainingSec.value })
  }
  return t('register')
})

async function submit() {
  if (!canSubmit.value) {
    return
  }

  loading.value = true
  error.value = null

  try {
    await $fetch('/api/_katecms/auth/register', {
      method: 'POST',
      body: {
        email: email.value.trim(),
        password: password.value,
        passwordConfirm: passwordConfirm.value,
        locale: chosenLocale.value,
      },
    })
    await navigateTo(paths.admin)
  }
  catch (err) {
    const parsed = parseAuthError(err, t('Could not register.'))
    error.value = parsed.message
    startCooldown(parsed.retryAfterMs, () => {
      error.value = null
    })
  }
  finally {
    loading.value = false
  }
}
</script>

<template>
  <div :class="rootClass">
    <div :class="`${rootClass}__card`">
      <div :class="`${rootClass}__title`">
        {{ isFirstUser ? t('createOwner') : t('register') }}
      </div>
      <div :class="`${rootClass}__subtitle`">
        <template v-if="isFirstUser">
          {{ t('This is the first account — it will automatically receive the owner role.') }}
        </template>
        <template v-else>
          {{ t('Fill in the form to create an account. New users are assigned the subscriber role.') }}
        </template>
      </div>

      <form
        :class="`${rootClass}__form`"
        @submit.prevent="submit"
      >
        <KateCmsFieldWrapper
          v-if="isFirstUser"
          field-key="cms-register-locale"
          :field="{ label: t('language') }"
        >
          <KateCmsUiSelect
            v-model="chosenLocale"
            :choices="ADMIN_UI_LOCALES.map(item => ({ val: item.code, lbl: item.name }))"
            :aria-label="t('language')"
          />
        </KateCmsFieldWrapper>

        <KateCmsFieldWrapper
          field-key="cms-register-email"
          :field="emailField"
        >
          <KateCmsInputControl
            v-model="email"
            type="email"
            field-key="cms-register-email"
            :field="emailField"
            autocomplete="email"
          />
        </KateCmsFieldWrapper>

        <KateCmsPasswordField
          v-model="password"
          field-key="cms-register-password"
          :field="passwordField"
          autocomplete="new-password"
          minlength="8"
        />

        <KateCmsPasswordField
          v-model="passwordConfirm"
          field-key="cms-register-password-confirm"
          :field="passwordConfirmField"
          autocomplete="new-password"
        />

        <div :class="`${rootClass}__actions`">
          <KateCmsUiButton
            tag="button"
            type="submit"
            :disabled="!canSubmit"
            :aria-label="submitLabel"
          >
            {{ submitLabel }}
          </KateCmsUiButton>
        </div>
      </form>

      <div
        v-if="error"
        :class="`${rootClass}__error`"
      >
        {{ t('Error: {message}', { message: error }) }}
      </div>

      <div
        v-if="!isFirstUser"
        :class="`${rootClass}__footer`"
      >
        {{ t('Already have an account?') }}
        <NuxtLink :to="paths.login">
          {{ t('login') }}
        </NuxtLink>
      </div>
    </div>
  </div>
</template>

<style lang="scss">
@use "../../assets/styles" as *;

@include katecms-document;
</style>

<style scoped lang="scss">
@use "../../assets/styles" as *;

$root: '.katecms-auth';

@include katecms-auth($root);
</style>
