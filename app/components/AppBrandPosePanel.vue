<script setup lang="ts">
const DEG = Math.PI / 180
const TRANSITION_DUR = 0.5 // seconds to ease from one pose into the next
const BODY_YAW = 180 // degrees the body can turn to either side, a full turn
const LOOK_YAW = 180 // degrees the head can turn to either side, a full turn
const LOOK_PITCH = 22 // degrees the head can look up or down, matching AppHomeHero
const EXPORT_PIXEL_RATIO = 4 // the PNG renders at four times the box's CSS size
const ORBIT_SPEED = 0.6 // degrees the body turns per pixel dragged across the canvas
// The light pad is a wall behind the camera: the dot is where the lamp hangs, always in front of
// him. A spread of 3 reaches about 70 degrees to the side or above without ever lighting from behind.
const LIGHT_SPREAD = 3
// Reads as 65 degrees to the right and 43 degrees up.
const LIGHT_X = 71
const LIGHT_Y = 74
// The artwork's rest pose looks left. The editor starts turned slightly right instead, while the
// controls still read 0 there.
const START_BODY_YAW = 40
const START_HEAD_YAW = 30
const POSE_ICONS: Record<string, string> = {
  rest: 'i-lucide-person-standing',
  wave: 'i-lucide-hand',
  point: 'i-lucide-pointer',
  cheer: 'i-lucide-party-popper'
}

const { t } = useI18n()
const POSE_KEYS = Object.keys(NAMED_POSES)
const active = ref(POSE_KEYS[0]!)
const ready = ref(false)
const bodyYaw = ref(0)
const headYaw = ref(0)
const headPitch = ref(0)
const lightX = ref(LIGHT_X)
const lightY = ref(LIGHT_Y)
const lightAngles = computed(() => {
  const x = (lightX.value / 100) * LIGHT_SPREAD
  const y = (lightY.value / 100) * LIGHT_SPREAD
  return {
    azimuth: Math.round(Math.atan2(x, 1) / DEG),
    elevation: Math.round(Math.atan2(y, Math.hypot(1, x)) / DEG)
  }
})
// Where the light sits on screen: its direction seen from the camera, scaled out from the middle.
const MARKER_REACH = 44
const lightMarker = computed(() => {
  const x = (lightX.value / 100) * LIGHT_SPREAD
  const y = (lightY.value / 100) * LIGHT_SPREAD
  const length = Math.hypot(x, y, 1)
  return { x: 50 + (x / length) * MARKER_REACH, y: 50 - (y / length) * MARKER_REACH }
})
const orbiting = ref(false)
const draggingSun = ref(false)

const viewportEl = useTemplateRef<HTMLDivElement>('viewportEl')
const onSunDown = (e: PointerEvent) => {
  draggingSun.value = true
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
}
const onSunMove = (e: PointerEvent) => {
  if (!draggingSun.value || !viewportEl.value) return
  const rect = viewportEl.value.getBoundingClientRect()
  let u = (((e.clientX - rect.left) / rect.width) * 100 - 50) / MARKER_REACH
  let v = (50 - ((e.clientY - rect.top) / rect.height) * 100) / MARKER_REACH
  const reach = Math.hypot(u, v)
  if (reach > 0.99) {
    u *= 0.99 / reach
    v *= 0.99 / reach
  }
  const depth = Math.sqrt(1 - u * u - v * v)
  lightX.value = Math.round(Math.min(100, Math.max(-100, (u / depth / LIGHT_SPREAD) * 100)))
  lightY.value = Math.round(Math.min(100, Math.max(0, (v / depth / LIGHT_SPREAD) * 100)))
}

const boxEl = useTemplateRef<HTMLDivElement>('boxEl')
const canvasEl = useTemplateRef<HTMLCanvasElement>('canvasEl')

const wrap = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180

const isDefault = computed(() => !bodyYaw.value && !headYaw.value && !headPitch.value
  && lightX.value === LIGHT_X && lightY.value === LIGHT_Y)

const resetHead = () => {
  headYaw.value = 0
  headPitch.value = 0
}
const resetLight = () => {
  lightX.value = LIGHT_X
  lightY.value = LIGHT_Y
}

let orbitX = 0
const onOrbitDown = (e: PointerEvent) => {
  if (e.button !== 0) return
  orbiting.value = true
  orbitX = e.clientX
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
}
const onOrbitMove = (e: PointerEvent) => {
  if (!orbiting.value) return
  bodyYaw.value = Math.round(wrap(bodyYaw.value + (e.clientX - orbitX) * ORBIT_SPEED))
  orbitX = e.clientX
}

const reset = () => {
  resetHead()
  resetLight()
  bodyYaw.value = 0
}

const blend = (from: Pose, to: Pose, u: number): Pose => {
  const pose: Pose = {}
  for (const key of new Set([...Object.keys(from), ...Object.keys(to)])) {
    const start = from[key] ?? 0
    pose[key] = start + ((to[key] ?? 0) - start) * u
  }
  return pose
}

let select = (_key: string) => {}
let look = () => {}
let exportPng = () => {}

watch([bodyYaw, headYaw, headPitch, lightAngles], () => look())

onMounted(async () => {
  const box = boxEl.value
  const canvas = canvasEl.value
  if (!box || !canvas) return

  let unmounted = false
  let raf = 0
  let cleanup = () => {}
  onBeforeUnmount(() => {
    unmounted = true
    cancelAnimationFrame(raf)
    cleanup()
  })

  // Imported on demand so three.js stays out of the entry bundle.
  const mascot = await import('~/utils/mascot')
    .then(m => m.createMascot(canvas, '/assets/mascot.glb'))
    .catch(() => null)
  if (!mascot) return
  if (unmounted) {
    mascot.dispose()
    return
  }

  const applyPose = createPoser(mascot.joints)
  const restYaw = mascot.joints.head!.rotation.y / DEG
  let current: Pose = { ...NAMED_POSES[active.value] }

  // The pad treats up as positive, the rig looks down for positive pitch.
  const draw = (pose: Pose) => {
    mascot.setLight(lightAngles.value.azimuth, lightAngles.value.elevation)
    applyPose({ ...pose, 'mascot.y': START_BODY_YAW + bodyYaw.value }, -headPitch.value, restYaw + START_HEAD_YAW + headYaw.value)
    mascot.render()
    ready.value = true
  }

  select = (key: string) => {
    active.value = key
    const from = current
    const to = NAMED_POSES[key] ?? {}
    const t0 = performance.now()
    cancelAnimationFrame(raf)
    const tick = () => {
      const u = Math.min(1, (performance.now() - t0) / (TRANSITION_DUR * 1000))
      current = blend(from, to, easeInOut(u))
      draw(current)
      if (u < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
  }

  look = () => draw(current)

  exportPng = () => {
    mascot.setSize(box.clientWidth, box.clientHeight, EXPORT_PIXEL_RATIO)
    draw(current)
    const link = document.createElement('a')
    link.href = canvas.toDataURL('image/png')
    link.download = `knecht-${active.value}.png`
    link.click()
    mascot.setSize(box.clientWidth, box.clientHeight)
    draw(current)
  }

  const resize = new ResizeObserver(() => {
    mascot.setSize(box.clientWidth, box.clientHeight)
    draw(current)
  })
  resize.observe(box)
  cleanup = () => {
    resize.disconnect()
    mascot.dispose()
  }

  mascot.setSize(box.clientWidth, box.clientHeight)
  draw(current)
})
</script>

<template>
  <div class="overflow-hidden rounded-2xl border border-default bg-default lg:flex lg:h-[42rem]">
    <div
      ref="viewportEl"
      class="relative flex flex-1 touch-pan-y select-none items-center justify-center bg-[radial-gradient(var(--ui-border-accented)_1px,transparent_1px)] p-6 [background-size:20px_20px]"
      :class="orbiting ? 'cursor-grabbing' : 'cursor-grab'"
      @pointerdown="onOrbitDown"
      @pointermove="onOrbitMove"
      @pointerup="orbiting = false"
      @pointercancel="orbiting = false"
    >
      <svg
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 size-full text-primary/50"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        <line
          x1="50"
          y1="50"
          :x2="lightMarker.x"
          :y2="lightMarker.y"
          stroke="currentColor"
          stroke-width="1.5"
          stroke-dasharray="4 4"
          vector-effect="non-scaling-stroke"
        />
      </svg>
      <div
        ref="boxEl"
        class="relative aspect-[654/1199] h-72 shrink-0 md:h-96 lg:h-full"
      >
        <img
          src="/assets/brand/knecht-start.webp"
          alt=""
          width="1322"
          height="1492"
          class="drop-shadow-mascot pointer-events-none absolute bottom-0 left-[-50%] h-[120%] w-[195%] max-w-none"
          :class="{ 'opacity-0': ready }"
        >
        <canvas
          ref="canvasEl"
          aria-hidden="true"
          class="drop-shadow-mascot pointer-events-none absolute bottom-0 max-w-none"
          :class="{ 'opacity-0': !ready }"
        />
      </div>
      <div
        :aria-label="t('brand.look.lightHint')"
        class="absolute flex size-10 -translate-x-1/2 -translate-y-1/2 touch-none items-center justify-center rounded-full text-primary hover:bg-primary/10"
        :class="draggingSun ? 'cursor-grabbing bg-primary/10' : 'cursor-grab'"
        :style="{ left: `${lightMarker.x}%`, top: `${lightMarker.y}%` }"
        @pointerdown.stop="onSunDown"
        @pointermove="onSunMove"
        @pointerup="draggingSun = false"
        @pointercancel="draggingSun = false"
      >
        <UIcon
          name="i-lucide-sun"
          class="size-6"
        />
      </div>
      <div class="pointer-events-none absolute bottom-3 left-3 flex items-center gap-1.5 rounded-md border border-default bg-elevated/80 px-2 py-1 text-xs text-muted backdrop-blur">
        <UIcon
          name="i-lucide-move-horizontal"
          class="size-3.5"
        />
        {{ t('brand.look.orbitHint') }}
      </div>
    </div>

    <aside class="grid border-t border-default sm:grid-cols-2 lg:flex lg:w-80 lg:flex-col lg:border-l lg:border-t-0">
      <section class="border-b border-default p-5 sm:col-span-2">
        <div class="mb-3 text-sm font-medium text-default">
          {{ t('brand.poses.title') }}
        </div>
        <div class="grid grid-cols-4 gap-2">
          <button
            v-for="key in POSE_KEYS"
            :key="key"
            type="button"
            class="flex h-16 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border text-xs transition-colors"
            :class="active === key
              ? 'border-primary bg-primary/10 text-primary'
              : 'border-default bg-elevated/40 text-muted hover:bg-elevated hover:text-highlighted'"
            :aria-pressed="active === key"
            @click="select(key)"
          >
            <UIcon
              :name="POSE_ICONS[key]!"
              class="size-5"
            />
            {{ t(`brand.poses.${key}`) }}
          </button>
        </div>
      </section>

      <section class="border-b border-default p-5 sm:border-r lg:border-r-0">
        <div class="mb-3 flex items-center justify-between">
          <div class="text-sm font-medium text-default">
            {{ t('brand.look.head') }}
          </div>
          <span class="text-xs text-dimmed">{{ t('brand.look.headHint') }}</span>
        </div>
        <AppBrandPad
          v-model:x="headYaw"
          v-model:y="headPitch"
          :label="t('brand.look.headHint')"
          :x-min="-LOOK_YAW"
          :x-max="LOOK_YAW"
          :y-min="-LOOK_PITCH"
          :y-max="LOOK_PITCH"
          @reset="resetHead"
        />
        <div class="mt-2 flex justify-between font-mono text-xs text-dimmed">
          <span>{{ t('brand.look.turn') }} {{ headYaw }}°</span>
          <span>{{ t('brand.look.tilt') }} {{ headPitch }}°</span>
        </div>
      </section>

      <section class="border-b border-default p-5">
        <div class="mb-3 flex items-center justify-between">
          <div class="text-sm font-medium text-default">
            {{ t('brand.look.light') }}
          </div>
          <span class="text-xs text-dimmed">{{ t('brand.look.lightHint') }}</span>
        </div>
        <AppBrandPad
          v-model:x="lightX"
          v-model:y="lightY"
          :label="t('brand.look.lightHint')"
          :x-min="-100"
          :x-max="100"
          :y-min="0"
          :y-max="100"
          @reset="resetLight"
        />
        <div class="mt-2 flex justify-between font-mono text-xs text-dimmed">
          <span>{{ t('brand.look.angle') }} {{ lightAngles.azimuth }}°</span>
          <span>{{ t('brand.look.height') }} {{ lightAngles.elevation }}°</span>
        </div>
      </section>

      <section class="p-5 sm:col-span-2">
        <div class="mb-3 flex items-center justify-between">
          <div class="text-sm font-medium text-default">
            {{ t('brand.look.body') }}
          </div>
          <span class="font-mono text-xs text-dimmed">{{ t('brand.look.turn') }} {{ bodyYaw }}°</span>
        </div>
        <USlider
          v-model="bodyYaw"
          :min="-BODY_YAW"
          :max="BODY_YAW"
          :step="1"
          size="sm"
        />
      </section>

      <div class="mt-auto flex gap-2 border-t border-default p-4 sm:col-span-2">
        <UButton
          icon="i-lucide-rotate-ccw"
          :aria-label="t('brand.look.reset')"
          :title="t('brand.look.reset')"
          color="neutral"
          variant="outline"
          square
          class="aspect-square self-stretch justify-center"
          :ui="{ leadingIcon: 'size-4' }"
          :disabled="isDefault"
          @click="reset"
        />
        <UButton
          :label="t('brand.poses.export')"
          class="flex-1 justify-center"
          @click="exportPng()"
        />
      </div>
    </aside>
  </div>
</template>
