<script setup lang="ts">
export interface RunStep {
  icon: string
  color: string
  title: string
  detail: string
}

const props = defineProps<{
  workflow: string
  source: SourceKey
  steps: RunStep[]
  out: { head: string, body: string, link: string }
}>()

type StepState = 'done' | 'active' | 'todo'

const { t } = useI18n()

const rootEl = useTemplateRef<HTMLElement>('rootEl')
const { pos, playing, toggle } = useRunPlayer(rootEl, props.steps.length)

const done = computed(() => pos.value >= props.steps.length)

const control = computed(() => {
  if (playing.value) return { icon: 'i-lucide-pause', label: t('useCases.player.pause') }
  if (done.value) return { icon: 'i-lucide-rotate-ccw', label: t('useCases.player.replay') }
  return { icon: 'i-lucide-play', label: t('useCases.player.play') }
})

const stateOf = (index: number): StepState => {
  if (done.value || pos.value > index) return 'done'
  return pos.value === index ? 'active' : 'todo'
}

const rowClass: Record<StepState, string> = {
  done: 'border-default',
  active: 'border-accented',
  todo: 'border-transparent opacity-45'
}

const statusTone: Record<StepState, 'primary' | 'orange' | 'neutral'> = {
  done: 'primary',
  active: 'orange',
  todo: 'neutral'
}
</script>

<template>
  <div
    ref="rootEl"
    class="overflow-hidden rounded-xl border border-default bg-default"
  >
    <div class="flex items-center justify-between gap-3 border-default bg-elevated px-4 py-2 sm:px-4.5">
      <span class="truncate text-sm text-highlighted">{{ workflow }}</span>
      <UButton
        :icon="control.icon"
        color="neutral"
        variant="subtle"
        size="sm"
        class="shrink-0"
        :aria-label="control.label"
        :title="control.label"
        @click="toggle"
      />
    </div>

    <ol class="flex flex-col gap-2 p-3 sm:p-4.5">
      <li
        v-for="(step, i) in steps"
        :key="i"
        class="flex items-start gap-3 rounded-md border bg-elevated px-3.75 py-3 transition-all duration-400"
        :class="rowClass[stateOf(i)]"
      >
        <AppIconBox
          :icon="step.icon"
          class="mt-0.5"
          :class="step.color"
        />

        <div class="min-w-0 flex-1">
          <div
            class="text-sm font-semibold"
            :class="stateOf(i) === 'todo' ? 'text-muted' : 'text-highlighted'"
          >
            {{ step.title }}
          </div>
          <div class="mt-0.5 truncate text-xs text-dimmed">
            {{ step.detail }}
          </div>
        </div>

        <AppTag
          :tone="statusTone[stateOf(i)]"
          :label="$t(`useCases.player.status.${stateOf(i)}`)"
        />
      </li>
    </ol>

    <AppAlert
      class="mx-3 mb-3 transition-all duration-500 ease-soft sm:mx-4.5 sm:mb-4.5"
      :class="done ? 'translate-y-0 opacity-100' : 'translate-y-2.5 opacity-0'"
      :aria-hidden="!done"
    >
      <template #icon>
        <AppIconBox
          :icon="SOURCE_META[source].icon"
          class="mt-0.5"
          :class="SOURCE_META[source].color"
        />
      </template>
      <span class="line-clamp-3"><span class="font-medium">{{ out.head }}</span> · {{ out.body }}</span>
      <span class="mt-1 block truncate underline underline-offset-2">{{ out.link }}</span>
    </AppAlert>
  </div>
</template>
