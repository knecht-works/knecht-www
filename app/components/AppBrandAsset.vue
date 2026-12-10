<script setup lang="ts">
defineProps<{
  variant: 'dark' | 'light'
  labelKey: string
  svg: string
  png: string
  /** The asset already carries its own background tile, so the preview needs none. */
  selfContained?: boolean
  /** 'square' gives the card a fixed, compact size so a square mark fills it instead of floating in a wide strip. */
  shape?: 'wide' | 'square'
}>()

const { t } = useI18n()
</script>

<template>
  <div class="overflow-hidden rounded-2xl border border-default bg-default">
    <div
      class="flex items-center justify-center"
      :class="[
        shape === 'square' ? 'p-6' : 'p-8',
        selfContained ? '' : (variant === 'light' ? 'bg-white' : 'bg-black')
      ]"
    >
      <img
        :src="png"
        alt=""
        :class="[shape === 'square' ? 'h-28 w-auto object-contain' : 'h-auto w-full max-w-96', { 'rounded-lg': selfContained }]"
      >
    </div>

    <div class="flex items-center justify-between gap-3 border-t border-default px-4 py-3">
      <span class="text-sm font-medium text-highlighted">{{ t(`brand.variant.${labelKey}`) }}</span>
      <UFieldGroup>
        <UButton
          :href="svg"
          external
          download
          :label="t('brand.download.svg')"
          color="neutral"
          variant="subtle"
          size="sm"
        />
        <UButton
          :href="png"
          external
          download
          :label="t('brand.download.png')"
          color="neutral"
          variant="subtle"
          size="sm"
        />
      </UFieldGroup>
    </div>
  </div>
</template>
