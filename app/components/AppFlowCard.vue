<script setup lang="ts">
defineProps<{
  title: string
  text: string
  source?: SourceKey
  icon?: string
  tileClass?: string
}>()
</script>

<template>
  <div
    class="flex items-center gap-3.5 rounded-lg border border-default bg-elevated px-4 py-3.5"
  >
    <AppSourceMark
      v-if="source"
      :source="source"
    />
    <span
      v-else-if="icon"
      class="grid size-9 shrink-0 place-items-center rounded-md"
      :class="tileClass"
    >
      <UIcon
        :name="icon"
        class="size-5"
      />
    </span>

    <div class="min-w-0">
      <div class="leading-5 font-semibold text-highlighted">
        {{ title }}
      </div>
      <div class="mt-0.5 text-sm/5 text-muted">
        {{ text }}
      </div>
    </div>
  </div>
</template>
