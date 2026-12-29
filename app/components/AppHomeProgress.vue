<script setup lang="ts">
import { animate, inView } from 'motion-v'

const progress = 90

const displayed = ref(0)
const barEl = useTemplateRef<HTMLElement>('barEl')

onMounted(() => {
  if (!barEl.value) return

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (prefersReduced) {
    displayed.value = progress
    return
  }

  const stop = inView(barEl.value, () => {
    animate(0, progress, {
      duration: 2,
      ease: [0.16, 1, 0.3, 1], // fast start, long slow ease-out (easeOutExpo)
      onUpdate: v => (displayed.value = v)
    })
    stop?.()
  }, { amount: 0.6 })

  onBeforeUnmount(() => stop?.())
})

type Status = 'done' | 'progress' | 'rest'

const { t } = useI18n()

const statusTone: Record<Status, 'primary' | 'orange' | 'neutral'> = {
  done: 'primary',
  progress: 'orange',
  rest: 'neutral'
}

const phaseMeta: { status: Status, key: string }[] = [
  { status: 'done', key: 'ideaValidation' },
  { status: 'done', key: 'branding' },
  { status: 'done', key: 'techStack' },
  { status: 'done', key: 'dashboardDesign' },
  { status: 'done', key: 'prototype' },
  { status: 'done', key: 'installer' },
  { status: 'done', key: 'updateService' },
  { status: 'done', key: 'githubTrigger' },
  { status: 'done', key: 'knechtLives' },
  { status: 'done', key: 'jiraTrigger' },
  { status: 'done', key: 'sshIde' },
  { status: 'done', key: 'feedbackLoop' },
  { status: 'done', key: 'langdockSupport' },
  { status: 'done', key: 'agentHistory' },
  { status: 'done', key: 'managedHosting' },
  { status: 'done', key: 'docs' },
  { status: 'done', key: 'noDdev' },
  { status: 'done', key: 'jiraImprove' },
  { status: 'done', key: 'planeTrigger' },
  { status: 'done', key: 'linearTrigger' },
  { status: 'done', key: 'sessionsRework' },
  { status: 'done', key: 'projectAiSettings' },
  { status: 'done', key: 'mcpSupport' },
  { status: 'done', key: 'workflowEditor' },
  { status: 'done', key: 'projectsUi' },
  { status: 'done', key: 'globalAiRules' },
  { status: 'done', key: 'resourceOverview' },
  { status: 'done', key: 'simplifyProjectSetup' },
  { status: 'progress', key: 'betaTesters' },
  { status: 'progress', key: 'factories' },
  { status: 'rest', key: 'testActions' },
  { status: 'rest', key: 'gitlabSupport' },
  { status: 'rest', key: 'slackIntegration' },
  { status: 'rest', key: 'browserValidation' },
  { status: 'rest', key: 'notifications' },
  { status: 'rest', key: 'pricing' }
]

const phases = computed(() => phaseMeta.map(phase => ({
  ...phase,
  title: t(`progress.phases.${phase.key}.title`),
  text: t(`progress.phases.${phase.key}.text`)
})))

const trackEl = useTemplateRef<HTMLElement>('trackEl')

// Arrow nav state: the scrollbar is hidden, so these buttons are the only
// pointer affordance for mouse users without a trackpad.
const canPrev = ref(false)
const canNext = ref(false)

function updateArrows() {
  const track = trackEl.value
  if (!track) return
  canPrev.value = track.scrollLeft > 1
  canNext.value = track.scrollLeft < track.scrollWidth - track.clientWidth - 1
}

function scrollByCards(dir: 1 | -1) {
  const track = trackEl.value
  if (!track) return
  const card = track.querySelector('article')
  const gap = 16 // gap-4
  const amount = card ? card.offsetWidth + gap : track.clientWidth * 0.8
  track.scrollBy({ left: dir * amount, behavior: 'smooth' })
}

onMounted(() => {
  const track = trackEl.value
  if (!track) return

  track.addEventListener('scroll', updateArrows, { passive: true })
  const ro = new ResizeObserver(updateArrows)
  ro.observe(track)
  onBeforeUnmount(() => {
    track.removeEventListener('scroll', updateArrows)
    ro.disconnect()
  })

  let lastDone = -1
  phaseMeta.forEach((p, i) => {
    if (p.status === 'done') lastDone = i
  })

  // Layout is final once the component is mounted, so no rAF is needed. It would
  // also never fire while the page loads in a background tab.
  const styles = getComputedStyle(track)
  const padLeft = parseFloat(styles.paddingInlineStart) || 0
  const padRight = parseFloat(styles.paddingInlineEnd) || 0
  const first = track.children[0] as HTMLElement | undefined
  const gap = 16 // gap-4
  const perView = first ? Math.floor((track.clientWidth - padLeft - padRight + gap) / (first.offsetWidth + gap)) : 1

  // Start at the last finished phase. With room for three or more cards, start
  // one card earlier so two finished phases stay visible next to the work in
  // progress.
  const startIndex = Math.max(0, perView >= 3 ? lastDone - 1 : lastDone)
  const card = startIndex > 0 ? (track.children[startIndex] as HTMLElement | undefined) : undefined

  if (card) {
    // Align the card to the content edge (track's inner padding), not the bled-out
    // border edge.
    track.scrollLeft += card.getBoundingClientRect().left - track.getBoundingClientRect().left - padLeft
  }
  updateArrows()
})
</script>

<template>
  <section
    id="roadmap"
    class="overflow-x-clip"
  >
    <div class="container pt-default ">
      <AppSectionHeading
        :title="$t('progress.title')"
        :text="$t('progress.intro')"
      />

      <div class="col-span-full mt-8">
        <div
          ref="trackEl"
          class="scrollbar-none slider-bleed slider-fade flex snap-x snap-mandatory gap-4 overflow-x-auto"
        >
          <article
            v-for="phase in phases"
            :key="phase.key"
            class="flex w-70 shrink-0 snap-start flex-col rounded-lg border border-default bg-default p-6 sm:w-[320px]"
          >
            <div class="flex">
              <AppTag
                :tone="statusTone[phase.status]"
                :label="$t(`progress.status.${phase.status}`)"
              />
            </div>

            <h3 class="title-item mt-5 text-highlighted">
              {{ phase.title }}
            </h3>

            <p class="mt-2 text-sm/5.5 text-muted">
              {{ phase.text }}
            </p>
          </article>
        </div>
      </div>

      <div
        v-show="canPrev || canNext"
        class="col-span-full mt-6 flex gap-2"
      >
        <UButton
          icon="i-lucide-arrow-left"
          color="neutral"
          variant="subtle"
          size="lg"
          :aria-label="$t('progress.prev')"
          :disabled="!canPrev"
          @click="scrollByCards(-1)"
        />
        <UButton
          icon="i-lucide-arrow-right"
          color="neutral"
          variant="subtle"
          size="lg"
          :aria-label="$t('progress.next')"
          :disabled="!canNext"
          @click="scrollByCards(1)"
        />
      </div>
    </div>
  </section>
</template>
