<script setup lang="ts">
const props = defineProps<{ label: string, xMin: number, xMax: number, yMin: number, yMax: number }>()
const x = defineModel<number>('x', { required: true })
const y = defineModel<number>('y', { required: true })
const emit = defineEmits<{ reset: [] }>()

const dragging = ref(false)
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

const dotStyle = computed(() => ({
  left: `${((x.value - props.xMin) / (props.xMax - props.xMin)) * 100}%`,
  top: `${(1 - (y.value - props.yMin) / (props.yMax - props.yMin)) * 100}%`
}))

const move = (e: PointerEvent) => {
  if (!dragging.value) return
  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
  const u = clamp((e.clientX - rect.left) / rect.width, 0, 1)
  const v = clamp((e.clientY - rect.top) / rect.height, 0, 1)
  x.value = Math.round(props.xMin + u * (props.xMax - props.xMin))
  y.value = Math.round(props.yMax - v * (props.yMax - props.yMin))
}
const down = (e: PointerEvent) => {
  dragging.value = true
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  move(e)
}
const key = (e: KeyboardEvent) => {
  const scale = e.shiftKey ? 3 : 1
  const xStep = Math.max(1, Math.round((props.xMax - props.xMin) / 72)) * scale
  const yStep = Math.max(1, Math.round((props.yMax - props.yMin) / 36)) * scale
  if (e.key === 'ArrowLeft') x.value = clamp(x.value - xStep, props.xMin, props.xMax)
  else if (e.key === 'ArrowRight') x.value = clamp(x.value + xStep, props.xMin, props.xMax)
  else if (e.key === 'ArrowUp') y.value = clamp(y.value + yStep, props.yMin, props.yMax)
  else if (e.key === 'ArrowDown') y.value = clamp(y.value - yStep, props.yMin, props.yMax)
  else return
  e.preventDefault()
}
</script>

<template>
  <div
    tabindex="0"
    :aria-label="label"
    class="relative aspect-[3/1] w-full touch-none overflow-hidden rounded-lg border border-default bg-elevated/40 outline-none focus-visible:ring-2 focus-visible:ring-primary"
    :class="dragging ? 'cursor-grabbing' : 'cursor-crosshair'"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="dragging = false"
    @pointercancel="dragging = false"
    @keydown="key"
    @dblclick="emit('reset')"
  >
    <div class="absolute inset-y-0 left-1/4 w-px bg-(--ui-border-muted)" />
    <div class="absolute inset-y-0 left-3/4 w-px bg-(--ui-border-muted)" />
    <div class="absolute inset-y-0 left-1/2 w-px bg-(--ui-border-accented)" />
    <div class="absolute inset-x-0 top-1/2 h-px bg-(--ui-border-accented)" />
    <div
      class="pointer-events-none absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-(--ui-bg) bg-primary ring-4 ring-primary/25 transition-transform"
      :class="{ 'scale-125': dragging }"
      :style="dotStyle"
    />
  </div>
</template>
