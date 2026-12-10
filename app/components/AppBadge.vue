<script setup lang="ts">
defineProps<{
  label?: string
  icon?: string
  trailingIcon?: string
  to?: string
  target?: string
}>()
</script>

<template>
  <component
    :is="to ? 'NuxtLink' : 'span'"
    :to="to || undefined"
    :target="target"
    class="inline-flex items-center gap-2 rounded-full border border-default bg-elevated px-3 py-[7px] font-mono text-xs leading-none text-muted"
    :class="to && 'cursor-pointer transition-colors hover:border-accented'"
  >
    <UIcon
      v-if="icon"
      :name="icon"
      class="size-4"
    />

    <slot>{{ label }}</slot>

    <UIcon
      v-if="trailingIcon"
      :name="trailingIcon"
      class="size-4"
    />
  </component>
</template>
