<script setup lang="ts">
defineProps<{
  icon: string
}>()
</script>

<template>
  <span class="grid size-8.5 flex-none place-items-center rounded-md border border-default bg-accented">
    <UIcon
      :name="icon"
      class="size-4"
    />
  </span>
</template>
