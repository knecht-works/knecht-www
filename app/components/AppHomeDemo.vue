<script setup lang="ts">
const { t } = useI18n()

const tabMeta = [
  {
    id: 'projekte',
    labelKey: 'demo.tabs.projects',
    image: '/assets/dashboard.png',
    url: '/projekte'
  },
  {
    id: 'detail',
    labelKey: 'demo.tabs.detail',
    image: '/assets/project.png',
    url: '/projekte/search-homepage'
  },
  {
    id: 'sessions',
    labelKey: 'demo.tabs.sessions',
    image: '/assets/sessions.png',
    url: '/projekte/search-homepage/sessions'
  },
  {
    id: 'health',
    labelKey: 'demo.tabs.health',
    image: '/assets/health.png',
    url: '/projekte/search-homepage/health'
  },
  {
    id: 'workflow',
    labelKey: 'demo.tabs.workflow',
    image: '/assets/workflow.png',
    url: '/workflows/bug-fix'
  }
]

const tabs = computed(() => tabMeta.map(tab => ({ ...tab, label: t(tab.labelKey) })))

const activeId = ref(tabMeta[0]!.id)
const activeTab = computed(() => tabs.value.find(tab => tab.id === activeId.value) ?? tabs.value[0]!)

// The stacked screenshots all count as in view for lazy loading, so the inactive
// ones stay display:none until the page has loaded to keep them out of the LCP.
const pageLoaded = ref(false)
const markLoaded = () => {
  pageLoaded.value = true
}
onMounted(() => {
  if (document.readyState === 'complete') markLoaded()
  else window.addEventListener('load', markLoaded, { once: true })
})
</script>

<template>
  <section
    id="dashboard"
    class="overflow-hidden"
  >
    <div class="container pt-default">
      <AppSectionHeading
        :title="$t('demo.title')"
        :title-accent="$t('demo.titleAccent')"
        :text="$t('demo.description')"
      />

      <div
        class="col-span-full mt-8 -mx-(--container-margin-x) overflow-x-auto outside-container scrollbar-none"
      >
        <div
          role="tablist"
          class="flex w-max gap-1 rounded-xl border border-default bg-white/2 p-1"
        >
          <button
            v-for="(tab, i) in tabs"
            :key="tab.id"
            type="button"
            role="tab"
            :aria-selected="activeId === tab.id"
            :class="[
              'flex shrink-0 items-center gap-2.5 rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors duration-200 cursor-pointer',
              activeId === tab.id
                ? 'border-default bg-elevated text-highlighted shadow-sm'
                : 'border-transparent text-muted hover:text-highlighted'
            ]"
            @click="activeId = tab.id"
          >
            <span
              class="font-mono text-xs tabular-nums"
              :class="activeId === tab.id ? 'text-primary' : 'text-dimmed'"
            >
              {{ String(i + 1).padStart(2, '0') }}
            </span>
            {{ tab.label }}
          </button>
        </div>
      </div>

      <div
        class="col-span-full mt-6 w-full"
      >
        <AppBrowserFrame
          :url="activeTab.url"
          :action="$t('demo.browserAction')"
        >
          <!-- Render all screenshots (stacked, crossfaded via opacity) so
               the ipxStatic prerender generates an optimized /_ipx/ variant for
               each. With the previous single-image swap only the preselected tab
               was in the prerendered HTML, so the others had no static variant
               and 404'd at runtime (Cloudflare Pages has no IPX runtime). -->
          <div class="relative aspect-[1915/1098]">
            <NuxtImg
              v-for="tab in tabs"
              :key="tab.id"
              :src="tab.image"
              :alt="$t('demo.imageAlt', { label: tab.label })"
              :aria-hidden="tab.id === activeId ? undefined : 'true'"
              sizes="sm:100vw lg:1494px"
              format="webp"
              quality="100"
              loading="lazy"
              class="absolute inset-0 h-full w-full object-cover object-top transition-opacity duration-300 ease-out"
              :class="[
                tab.id === activeId ? 'opacity-100' : 'opacity-0 pointer-events-none',
                { hidden: !pageLoaded && tab.id !== activeId }
              ]"
            />
          </div>
        </AppBrowserFrame>
      </div>
    </div>
  </section>
</template>
