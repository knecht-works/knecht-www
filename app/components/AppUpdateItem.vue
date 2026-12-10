<script setup lang="ts">
const props = defineProps<{
  update: {
    path: string
    title: string
    date: string
    tag?: string
    description?: string
  }
}>()

const formatDate = useFormatDate()
const formattedDate = computed(() => formatDate(props.update.date))
</script>

<template>
  <NuxtLink
    :to="update.path"
    class="group grid grid-cols-[1fr_auto] gap-3 py-6 lg:grid-cols-[200px_1fr_auto] lg:gap-8"
  >
    <div class="flex items-center gap-4 lg:flex-col lg:items-start lg:gap-3">
      <span class="font-mono text-sm text-muted">{{ formattedDate }}</span>
      <AppTag
        v-if="update.tag"
        tone="primary"
        :label="update.tag"
      />
    </div>

    <div class="max-w-2xl max-lg:col-span-2">
      <h3 class="title-item text-highlighted transition-colors group-hover:text-primary">
        {{ update.title }}
      </h3>
      <p
        v-if="update.description"
        class="mt-2 text-sm leading-relaxed text-muted sm:text-base"
      >
        {{ update.description }}
      </p>
    </div>

    <UIcon
      name="i-lucide-arrow-right"
      class="size-5 justify-self-end text-dimmed transition group-hover:translate-x-0.5 group-hover:text-highlighted max-lg:col-start-2 max-lg:row-start-1 max-lg:self-center lg:self-end"
    />
  </NuxtLink>
</template>
