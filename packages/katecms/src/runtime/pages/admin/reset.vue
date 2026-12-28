<script setup lang="ts">
import { computed, ref } from 'vue'
import { $fetch, navigateTo, useHead, useRoute } from '#imports'
import { parseAuthError } from '../../utils/auth-error'
import { useAuthCooldown } from '../../composables/useAuthCooldown'
import { useCmsPaths } from '../../composables/useCmsPaths'
import { useAdminI18n } from '../../composables/useAdminI18n'

const rootClass = 'katecms-auth'

const paths = useCmsPaths()
const route = useRoute()
const { t } = useAdminI18n()

useHead({
  bodyAttrs: {
    id: 'katecms-body',
  },
  title: () => t('Reset password'),
})

const { remainingSec, locked, start: startCooldown } = useAuthCooldown()
const passwordField = computed(() => ({ type: 'password' as const, label: t('Password'), required: true }))
const passwordConfirmField = computed(() => ({ type: 'password' as const, label: t('Confirm password'), required: true }))
const token = computed(() => typeof route.query.token === 'string' ? route.query.token : '')
const password = ref('')
const passwordConfirm = ref('')
const loading = ref(false)
const error = ref<string | null>(null)

const canSubmit = computed(() =>
  !loading.value
  && !locked.value
  && token.value.length > 0
  && password.value.length > 0
  && passwordConfirm.value.length > 0,
)

const submitLabel = computed(() => {
  if (loading.value) {
    return t('Saving…')
  }
  if (locked.value) {
    return t('Wait {count} sec.', { count: remainingSec.value })
  }
  return t('Save password')
})

async function submit() {
  if (!canSubmit.value) {
    return
  }

  loading.value = true
  error.value = null

  try {
    await $fetch('/api/_katecms/auth/reset', {
      method: 'POST',
      body: {
        token: token.value,
        password: password.value,
        passwordConfirm: passwordConfirm.value,
      },
    })
    await navigateTo(paths.admin)
  }
  catch (err) {
    const parsed = parseAuthError(err, t('Could not reset the password.'))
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
        {{ t('Reset password') }}
      </div>
      <div :class="`${rootClass}__subtitle`">
        {{ t('Choose a new password for this account.') }}
      </div>

      <div
        v-if="!token"
        :class="`${rootClass}__error`"
      >
        {{ t('This reset link is invalid or has expired.') }}
      </div>

      <form
        v-else
        :class="`${rootClass}__form`"
        @submit.prevent="submit"
      >
        <KateCmsPasswordField
          v-model="password"
          field-key="cms-reset-password"
          :field="passwordField"
          autocomplete="new-password"
          minlength="8"
        />

        <KateCmsPasswordField
          v-model="passwordConfirm"
          field-key="cms-reset-password-confirm"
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

      <div :class="`${rootClass}__footer`">
        <NuxtLink :to="paths.login">
          {{ t('Back to sign in') }}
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
