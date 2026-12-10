<script setup lang="ts">
type Variant = 'dark' | 'light'
type Shape = 'wide' | 'square'
type BrandAsset = { svg: string, png: string, variant: Variant, labelKey: string, selfContained?: boolean }
type BrandGroup = { key: string, shape: Shape, assets: BrandAsset[] }

const asset = (name: string, variant: Variant, labelKey: string, selfContained = false): BrandAsset => ({
  svg: `/assets/brand/${name}.svg`,
  png: `/assets/brand/${name}.png`,
  variant,
  labelKey,
  selfContained
})

const GROUPS: BrandGroup[] = [
  { key: 'logo', shape: 'wide', assets: [asset('logo-dark', 'dark', 'dark'), asset('logo-light', 'light', 'light')] },
  {
    key: 'mark',
    shape: 'square',
    assets: [
      asset('mark-dark', 'dark', 'dark'),
      asset('mark-light', 'light', 'light'),
      asset('mark-bg-dark', 'dark', 'darkTile', true),
      asset('mark-bg-light', 'light', 'lightTile', true)
    ]
  }
]

const { t } = useI18n()

useSeoMeta({
  title: t('brand.title'),
  description: t('brand.description')
})

defineOgImage('Knecht', {
  title: t('brand.title'),
  description: t('brand.description')
})
</script>

<template>
  <div class="container pt-hero">
    <article class="col-span-full">
      <NuxtLinkLocale
        to="/"
        class="inline-flex items-center gap-1.5 text-sm font-medium text-default transition-colors hover:text-highlighted"
      >
        <UIcon
          name="i-lucide-arrow-left"
          class="size-4"
        />
        {{ $t('common.home') }}
      </NuxtLinkLocale>

      <h1 class="mt-8 text-balance text-highlighted">
        {{ $t('brand.title') }}
      </h1>

      <p class="mt-3 max-w-(--text-width) text-pretty text-base leading-relaxed text-muted sm:text-lg">
        {{ $t('brand.description') }}
      </p>

      <AppBrandPosePanel class="mt-10" />

      <section
        v-for="group in GROUPS"
        :key="group.key"
        class="mt-12"
      >
        <h2 class="text-lg font-semibold text-highlighted">
          {{ $t(`brand.groups.${group.key}.title`) }}
        </h2>
        <p class="mt-1.5 text-sm text-muted">
          {{ $t(`brand.groups.${group.key}.description`) }}
        </p>

        <div
          class="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2"
          :class="group.shape === 'square' ? 'lg:grid-cols-4' : ''"
        >
          <AppBrandAsset
            v-for="brandAsset in group.assets"
            :key="brandAsset.svg"
            v-bind="brandAsset"
            :shape="group.shape"
          />
        </div>
      </section>
    </article>
  </div>
</template>
