<script setup lang="ts">
defineProps<{
  source: SourceKey
}>()
</script>

<template>
  <span
    class="grid size-9 shrink-0 place-items-center rounded-md"
    :class="SOURCE_META[source].tile"
  >
    <UIcon
      :name="SOURCE_META[source].icon"
      class="size-5"
    />
  </span>
</template>
