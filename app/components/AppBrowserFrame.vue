<script setup lang="ts">
withDefaults(defineProps<{
  url?: string
  action?: string
}>(), {
  url: 'app.knecht.dev/projects'
})
</script>

<template>
  <div class="shadow-browser overflow-hidden rounded-lg border border-default bg-default">
    <div class="flex items-center gap-4 border-b border-default bg-elevated px-4 py-2">
      <div class="flex shrink-0 items-center gap-2">
        <span class="size-3 rounded-full bg-error/80" />
        <span class="size-3 rounded-full bg-warning/80" />
        <span class="size-3 rounded-full bg-success/80" />
      </div>

      <div class="flex min-w-0 flex-1 items-center justify-center">
        <span class="flex items-center gap-2 truncate rounded-md bg-base px-3 py-1 font-mono text-xs text-muted">
          <UIcon
            name="i-lucide-lock"
            class="size-3 shrink-0"
          />
          {{ url }}
        </span>
      </div>

      <AppTag
        v-if="action"
        tone="primary"
        :label="action"
        class="max-sm:hidden"
      />
    </div>

    <div class="bg-base">
      <slot />
    </div>
  </div>
</template>
