<script setup lang="ts">
import { computed, ref } from 'vue'
import { $fetch, useHead } from '#imports'
import { parseAuthError } from '../../utils/auth-error'
import { useAuthCooldown } from '../../composables/useAuthCooldown'
import { useCmsPaths } from '../../composables/useCmsPaths'
import { useAdminI18n } from '../../composables/useAdminI18n'

const rootClass = 'katecms-auth'

const paths = useCmsPaths()
const { t } = useAdminI18n()

useHead({
  bodyAttrs: {
    id: 'katecms-body',
  },
  title: () => t('Forgot password'),
})

const { remainingSec, locked, start: startCooldown } = useAuthCooldown()
const emailField = computed(() => ({ label: t('Email'), required: true }))
const email = ref('')
const loading = ref(false)
const error = ref<string | null>(null)
const sent = ref(false)

const canSubmit = computed(() =>
  !loading.value
  && !locked.value
  && email.value.trim().length > 0,
)

const submitLabel = computed(() => {
  if (loading.value) {
    return t('Sending…')
  }
  if (locked.value) {
    return t('Wait {count} sec.', { count: remainingSec.value })
  }
  return t('Send reset link')
})

async function submit() {
  if (!canSubmit.value) {
    return
  }

  loading.value = true
  error.value = null
  sent.value = false

  try {
    await $fetch<{ ok: true, message: string }>('/api/_katecms/auth/forgot', {
      method: 'POST',
      body: {
        email: email.value.trim(),
      },
    })
    sent.value = true
  }
  catch (err) {
    const parsed = parseAuthError(err, t('Could not send the reset link.'))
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
        {{ t('Forgot password') }}
      </div>
      <div :class="`${rootClass}__subtitle`">
        {{ t('Enter the account email. If it is registered, a reset link will be sent.') }}
      </div>

      <form
        :class="`${rootClass}__form`"
        @submit.prevent="submit"
      >
        <KateCmsFieldWrapper
          field-key="cms-forgot-email"
          :field="emailField"
        >
          <KateCmsInputControl
            v-model="email"
            type="email"
            field-key="cms-forgot-email"
            :field="emailField"
            autocomplete="email"
          />
        </KateCmsFieldWrapper>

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
        v-if="sent"
        :class="`${rootClass}__subtitle`"
      >
        {{ t('If that email is registered, a reset link is on its way.') }}
      </div>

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
