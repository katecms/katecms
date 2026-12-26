<script setup lang="ts">
import { ref } from 'vue'
import IconPicker from './IconPicker.vue'
import type { FormContent, FormStep } from '../form/model'
import { updateStep, updateStepHeader } from '../form/model'

const rootClass = 'katecms-form-step-settings'


const props = defineProps<{
  content: FormContent
}>()

const emit = defineEmits<{
  update: [content: FormContent]
}>()

const openId = ref(props.content.steps[0]?.id ?? '')

function setHeader(partial: Partial<FormContent['stepHeader']>) {
  emit('update', updateStepHeader(props.content, partial))
}

function patchStep(stepId: string, partial: Partial<FormStep>) {
  emit('update', updateStep(props.content, stepId, partial))
}

function toggle(stepId: string) {
  openId.value = openId.value === stepId ? '' : stepId
}
</script>

<template>
  <div :class="rootClass">
    <div :class="`${rootClass}__heading`">
      Steps
    </div>

    <KateCmsTrueFalseField
      :model-value="content.stepHeader.show"
      field-key="step-header-show"
      :field="{ type: 'true_false', label: 'Show Step Header', ui: true, uiOnText: 'On', uiOffText: 'Off' }"
      @update:model-value="setHeader({ show: $event === true })"
    />
    <div
      v-if="content.stepHeader.show"
      :class="`${rootClass}__nested`"
    >
      <KateCmsTrueFalseField
        :model-value="content.stepHeader.showLabel"
        field-key="step-header-label"
        :field="{ type: 'true_false', label: 'Show Header Label', ui: true, uiOnText: 'On', uiOffText: 'Off' }"
        @update:model-value="setHeader({ showLabel: $event === true })"
      />
      <KateCmsTrueFalseField
        :model-value="content.stepHeader.showSubtitle"
        field-key="step-header-subtitle"
        :field="{ type: 'true_false', label: 'Show Header Subtitle', ui: true, uiOnText: 'On', uiOffText: 'Off' }"
        @update:model-value="setHeader({ showSubtitle: $event === true })"
      />
    </div>
    <KateCmsTrueFalseField
      :model-value="content.stepHeader.showIcon"
      field-key="step-header-icon"
      :field="{ type: 'true_false', label: 'Show Header Icon', ui: true, uiOnText: 'On', uiOffText: 'Off' }"
      @update:model-value="setHeader({ showIcon: $event === true })"
    />

    <div :class="`${rootClass}__list`">
      <div
        v-for="(step, index) in content.steps"
        :key="step.id"
        :class="`${rootClass}__item`"
      >
        <button
          type="button"
          :class="`${rootClass}__summary`"
          :aria-expanded="openId === step.id"
          @click="toggle(step.id)"
        >
          <span>{{ step.label || `Step ${index + 1}` }}</span>
          <span :class="`${rootClass}__chevron`">{{ openId === step.id ? '−' : '+' }}</span>
        </button>
        <div
          v-if="openId === step.id"
          :class="`${rootClass}__panel`"
        >
          <IconPicker
            v-if="content.stepHeader.showIcon"
            label="Step Icon"
            :model-value="step.icon"
            @update:model-value="patchStep(step.id, { icon: $event })"
          />
          <div :class="`${rootClass}__line`">
            <IconPicker
              compact
              label="Label prefix icon"
              :model-value="step.labelPrefix"
              @update:model-value="patchStep(step.id, { labelPrefix: $event })"
            />
            <KateCmsTextField
              :model-value="step.label"
              :field-key="`${step.id}-label`"
              :field="{ type: 'text', label: 'Step Label', maxLength: 80 }"
              @update:model-value="patchStep(step.id, { label: String($event ?? '') })"
            />
            <IconPicker
              compact
              label="Label suffix icon"
              :model-value="step.labelSuffix"
              @update:model-value="patchStep(step.id, { labelSuffix: $event })"
            />
          </div>
          <div :class="`${rootClass}__line`">
            <IconPicker
              compact
              label="Subtitle prefix icon"
              :model-value="step.subtitlePrefix"
              @update:model-value="patchStep(step.id, { subtitlePrefix: $event })"
            />
            <KateCmsTextField
              :model-value="step.subtitle"
              :field-key="`${step.id}-subtitle`"
              :field="{ type: 'text', label: 'Step Subtitle', maxLength: 160 }"
              @update:model-value="patchStep(step.id, { subtitle: String($event ?? '') })"
            />
            <IconPicker
              compact
              label="Subtitle suffix icon"
              :model-value="step.subtitleSuffix"
              @update:model-value="patchStep(step.id, { subtitleSuffix: $event })"
            />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use "katecms/styles" as *;
$root: '.katecms-form-step-settings';


#{$root} {
  display: flex;
  flex-direction: column;
  gap: math-rem(12);

  &__heading {
    margin: 0;
    font-size: math-rem(12);
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: $color-muted;
  }

  &__nested {
    display: flex;
    flex-direction: column;
    gap: math-rem(8);
    margin-inline-start: math-rem(12);
    padding-inline-start: math-rem(12);
    border-inline-start: 1px solid $color-border;
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: math-rem(8);
  }

  &__item {
    border: 1px solid $color-border;
    border-radius: $border-radius;
    background: $color-surface;
  }

  &__summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: math-rem(8);
    width: 100%;
    padding-block: math-rem(8);
    padding-inline: math-rem(10);
    border: 0;
    background: transparent;
    color: $color-ink;
    font: inherit;
    font-weight: 600;
    text-align: start;
    cursor: pointer;
  }

  &__chevron {
    color: $color-muted;
  }

  &__panel {
    display: flex;
    flex-direction: column;
    gap: math-rem(10);
    padding-block-start: 0;
    padding-inline: math-rem(10);
    padding-block-end: math-rem(10);
  }

  &__line {
    display: grid;
    grid-template-columns: math-rem(36) minmax(0, 1fr) math-rem(36);
    gap: math-rem(8);
    align-items: end;
  }
}
</style>
