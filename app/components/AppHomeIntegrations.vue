<script setup lang="ts">
const { t } = useI18n()

const triggerMeta: { key: string, source: SourceKey }[] = [
  { key: 'github', source: 'github' },
  { key: 'jira', source: 'jira' },
  { key: 'plane', source: 'plane' },
  { key: 'linear', source: 'linear' }
]

const resultMeta = [
  { key: 'pr', icon: 'i-lucide-git-pull-request', tileClass: 'bg-accent-mint text-neutral-950' },
  { key: 'preview', icon: 'i-lucide-globe', tileClass: 'bg-accent-orange text-white' },
  { key: 'comment', icon: 'i-lucide-message-square-text', tileClass: 'bg-accent-violet text-neutral-950' }
]

const triggers = computed(() => triggerMeta.map(item => ({
  ...item,
  title: t(`integrations.triggers.${item.key}`)
})))

const stepMeta = [
  { key: 'boot', icon: 'i-lucide-box' },
  { key: 'run', icon: 'i-lucide-list-checks' },
  { key: 'ai', icon: 'i-lucide-sparkles' }
]

const centerSteps = computed(() => stepMeta.map(item => ({
  ...item,
  title: t(`integrations.center.steps.${item.key}`)
})))

const results = computed(() => resultMeta.map(item => ({
  ...item,
  title: t(`integrations.results.${item.key}.title`),
  text: t(`integrations.results.${item.key}.text`)
})))
</script>

<template>
  <section id="integrations">
    <div
      class="container pt-default"
    >
      <AppSectionHeading
        :title="$t('integrations.title')"
        :title-accent="$t('integrations.titleAccent')"
        :title-after="$t('integrations.titleAfter')"
        :text="$t('integrations.intro')"
      />

      <div
        class="col-span-full mt-8 flex flex-col rounded-xl border border-default bg-default p-5 sm:p-8 lg:grid lg:integration-grid lg:items-center lg:p-10 xl:integration-grid-xl"
      >
        <div class="grid grid-cols-2 gap-3">
          <div
            v-for="item in triggers"
            :key="item.key"
            class="flex flex-col items-center gap-2.5 rounded-lg border border-default bg-elevated px-4 py-5 font-semibold text-highlighted"
          >
            <AppSourceMark
              :source="item.source"
            />
            {{ item.title }}
          </div>
        </div>

        <AppFlowConnector />

        <div class="relative rounded-xl border border-default bg-elevated px-5 py-7 sm:flex sm:items-center sm:gap-5 sm:px-6 lg:block xl:flex xl:px-7">
          <div class="min-w-0 flex-1">
            <div class="leading-5 font-semibold text-highlighted">
              {{ $t('integrations.center.label') }}
            </div>
            <p class="mt-1.5 max-w-xs text-sm/5 text-muted">
              {{ $t('integrations.center.text') }}
            </p>

            <ol class="mt-3.5 flex flex-col gap-2">
              <li
                v-for="step in centerSteps"
                :key="step.key"
                class="flex items-center gap-2.5 rounded-md border border-default bg-accented px-3 py-2 text-sm font-medium text-highlighted"
              >
                <UIcon
                  :name="step.icon"
                  class="size-4 shrink-0 text-primary"
                />
                {{ step.title }}
              </li>
            </ol>
          </div>

          <img
            src="/assets/mascotFlow.webp"
            alt=""
            aria-hidden="true"
            width="321"
            height="624"
            loading="lazy"
            class="drop-shadow-mascot hidden h-52 w-auto shrink-0 select-none sm:block lg:hidden xl:block"
          >
        </div>

        <AppFlowConnector
          accent="orange"
          :delay="1.2"
        />

        <div class="flex flex-col gap-3">
          <AppFlowCard
            v-for="item in results"
            :key="item.key"
            :icon="item.icon"
            :tile-class="item.tileClass"
            :title="item.title"
            :text="item.text"
          />
        </div>
      </div>
    </div>
  </section>
</template>
