<script setup lang="ts">
type Tone = 'primary' | 'orange' | 'neutral'

withDefaults(defineProps<{
  label?: string
  tone?: Tone
}>(), {
  tone: 'neutral'
})

const TONE: Record<Tone, string> = {
  primary: 'bg-(--primary-bg) text-primary',
  orange: 'bg-(--status-orange-bg) text-accent-orange',
  neutral: 'bg-accented text-muted'
}
</script>

<template>
  <span
    class="inline-flex flex-none items-center rounded-md px-2 py-0.5 font-sans text-xs font-medium"
    :class="TONE[tone]"
  >
    <slot>{{ label }}</slot>
  </span>
</template>
