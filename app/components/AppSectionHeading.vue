<script setup lang="ts">
defineProps<{
  title: string
  titleAccent?: string
  /** Text that follows the accent when the accent sits mid-sentence. */
  titleAfter?: string
  text?: string
}>()
</script>

<template>
  <div class="col-span-full max-w-2xl">
    <h2 class="mega text-balance text-highlighted">
      {{ title }}
      <span
        v-if="titleAccent"
        class="text-primary"
      >{{ titleAccent }}</span>
      <template v-if="titleAfter">
        {{ ' ' + titleAfter }}
      </template>
    </h2>

    <p
      v-if="text"
      class="mt-5 text-pretty text-base/6.5 text-muted sm:text-lg/7"
    >
      {{ text }}
    </p>

    <slot />
  </div>
</template>
