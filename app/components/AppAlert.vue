<script setup lang="ts">
defineProps<{
  icon?: string
}>()
</script>

<template>
  <div class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 rounded-md bg-(--primary-bg) px-4 py-3 text-sm text-highlighted">
    <slot name="icon">
      <UIcon
        v-if="icon"
        :name="icon"
        class="mt-px size-4.5 flex-none text-primary"
      />
    </slot>
    <p class="min-w-0">
      <slot />
    </p>
  </div>
</template>
