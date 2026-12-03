<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { composeHatInnerSvg, composeMobBodyInnerSvg, type MobOutfit } from './mobWardrobe'

const props = withDefaults(defineProps<{
  roundId: string
  outfit: MobOutfit
  bannerText?: string
  reduced?: boolean
  fastForwarded?: boolean
}>(), {
  bannerText: '패배!',
  reduced: false,
  fastForwarded: false,
})

const emit = defineEmits<{ done: [] }>()

let instanceCounter = 0
const uid = `hd-${Date.now().toString(36)}-${++instanceCounter}`

// Frame thresholds matching GPT spec 3.8s storyboard (ms):
// 0: 0..840 (패 공개)
// 1: 840..1380 (도망 시도)
// 2: 1380..1570 (와앙)
// 3: 1570..1860 (툭)
// 4..9: 1860..2950 (우물우물 x 3 cycles)
// 10: 2950..3800+ (꿀꺽 / "파." + freeze)
const STEP_DURATIONS_MS = [840, 540, 190, 290, 180, 180, 180, 180, 180, 190] as const
const FINAL_HOLD_MS = 850 // 2950 + 850 = 3800ms total

const frame = ref(0)
const finished = ref(false)
let timer: number | undefined

const mobIdleSvg = computed(() => composeMobBodyInnerSvg(props.outfit, 'idle'))
const mobBustSvg = computed(() => composeMobBodyInnerSvg(props.outfit, 'bust'))
const hatInnerSvg = computed(() => composeHatInnerSvg(props.outfit.hat))

const anokoPoseSpec = computed(() => {
  const f = frame.value
  if (f === 0) return { img: './assets/hat-drop/pose_0.webp', x: 56, y: 62, w: 360, h: 295 }
  if (f === 1) return { img: './assets/hat-drop/pose_1.webp', x: 86, y: 56, w: 385, h: 316 }
  if (f === 2) return { img: './assets/hat-drop/pose_2.webp', x: 165, y: 34, w: 445, h: 365 }
  if (f === 3 || f === 5 || f === 7 || f === 9) {
    return { img: './assets/hat-drop/pose_3.webp', x: 72, y: 62, w: 360, h: 295 }
  }
  if (f === 4 || f === 6 || f === 8) {
    return { img: './assets/hat-drop/pose_4.webp', x: 70, y: 59, w: 366, h: 300 }
  }
  return { img: './assets/hat-drop/pose_5.webp', x: 72, y: 62, w: 360, h: 295 }
})

const activeMobHref = computed(() => (frame.value === 1 ? `#${uid}-mob-bust` : `#${uid}-mob-idle`))
const showMob = computed(() => frame.value <= 1)
const showBanner = computed(() => frame.value >= 4)
const showGulpText = computed(() => frame.value >= 10)
const chairTransform = computed(() => (frame.value >= 3 ? 'translate(592 300) rotate(-3)' : 'translate(592 300)'))

function clearPlaybackTimer() {
  if (timer !== undefined) {
    clearTimeout(timer)
    timer = undefined
  }
}

function finishImmediate() {
  clearPlaybackTimer()
  frame.value = 10
  if (!finished.value) {
    finished.value = true
    emit('done')
  }
}

function stepPlayback() {
  clearPlaybackTimer()
  if (props.reduced || props.fastForwarded) {
    finishImmediate()
    return
  }
  const f = frame.value
  if (f < STEP_DURATIONS_MS.length) {
    timer = window.setTimeout(() => {
      frame.value = f + 1
      stepPlayback()
    }, STEP_DURATIONS_MS[f])
    return
  }
  if (!finished.value) {
    timer = window.setTimeout(() => {
      finished.value = true
      emit('done')
    }, FINAL_HOLD_MS)
  }
}

watch(() => props.roundId, () => {
  finished.value = false
  frame.value = 0
  stepPlayback()
}, { immediate: true })

watch(() => [props.reduced, props.fastForwarded] as const, ([red, ff]) => {
  if (red || ff) finishImmediate()
})

onBeforeUnmount(clearPlaybackTimer)

defineExpose({ skipToFinal: finishImmediate })
</script>

<template>
  <svg
    class="hat-drop-stage"
    viewBox="0 0 800 404"
    width="800"
    height="404"
    role="img"
    :aria-label="`모자만 툭. ${bannerText}`"
    :data-frame="frame"
    :data-round-id="roundId"
  >
    <defs>
      <g :id="uid + '-mob-idle'" v-html="mobIdleSvg" />
      <g :id="uid + '-mob-bust'" v-html="mobBustSvg" />
      <g :id="uid + '-hat'" v-html="hatInnerSvg" />
      <g :id="uid + '-chair'" stroke="#443239" stroke-width="4" stroke-linejoin="round">
        <path fill="#9c6e59" d="M-52 4l7 72h8l1-72m72 0 1 72h8l9-72" />
        <rect x="-58" y="-66" width="116" height="85" rx="17" fill="#b38569" />
        <rect x="-49" y="-57" width="98" height="58" rx="14" fill="#d6ae88" />
        <rect x="-65" y="-3" width="130" height="17" rx="8" fill="#c99677" />
      </g>
    </defs>

    <!-- Lounge wall & floor from approved stage -->
    <rect width="800" height="404" fill="#f9f0de" />
    <path d="M0 270Q380 254 800 272V404H0Z" fill="#e9d8b9" />
    <path d="M0 271Q380 256 800 273" fill="none" stroke="#c7ae8d" stroke-width="2" />
    <g fill="#decbb1" opacity=".65">
      <path d="M21 34l3 5-3 5-3-5Z" /><path d="M93 34l3 5-3 5-3-5Z" /><path d="M165 34l3 5-3 5-3-5Z" />
      <path d="M237 34l3 5-3 5-3-5Z" /><path d="M309 34l3 5-3 5-3-5Z" /><path d="M381 34l3 5-3 5-3-5Z" />
      <path d="M453 34l3 5-3 5-3-5Z" /><path d="M525 34l3 5-3 5-3-5Z" /><path d="M597 34l3 5-3 5-3-5Z" />
      <path d="M669 34l3 5-3 5-3-5Z" /><path d="M741 34l3 5-3 5-3-5Z" />
    </g>
    <ellipse cx="592" cy="371" rx="97" ry="9" fill="#ccb799" />
    <ellipse cx="246" cy="352" rx="146" ry="12" fill="#ccb799" />

    <!-- Chair -->
    <use :href="'#' + uid + '-chair'" :transform="chairTransform" />

    <!-- Frame-matched hybrid Dealer Anoko sprite -->
    <image
      :href="anokoPoseSpec.img"
      :x="anokoPoseSpec.x"
      :y="anokoPoseSpec.y"
      :width="anokoPoseSpec.w"
      :height="anokoPoseSpec.h"
      preserveAspectRatio="xMidYMax meet"
    />

    <!-- Mob & Hat (same V02 #hat shape separates at frame 2) -->
    <g v-if="showMob" :transform="frame === 0 ? 'translate(501 140) scale(.56)' : 'translate(521 111) rotate(7 85 100) scale(.56)'">
      <use :href="activeMobHref" transform="translate(0 0)" />
      <use v-if="hatInnerSvg" :href="'#' + uid + '-hat'" transform="translate(161 72)" />
    </g>
    <template v-else-if="hatInnerSvg">
      <use
        v-if="frame === 2"
        :href="'#' + uid + '-hat'"
        transform="translate(652 92) rotate(29) scale(.56)"
      />
      <use
        v-else
        :href="'#' + uid + '-hat'"
        transform="translate(598 296) rotate(7) scale(.56)"
      />
    </template>

    <!-- Action motion cues -->
    <g v-if="frame === 1" stroke="#876c51" fill="none" stroke-width="3" stroke-linecap="round">
      <path d="M666 146l9-10m-6 22 13-4M560 282l-5 9m14-11-3 9" />
    </g>
    <path
      v-if="frame === 2"
      d="M537 127l-33-10m33 22-46-2m165-20 3 14m9-12-1 9"
      fill="none"
      stroke="#997461"
      stroke-width="3"
      stroke-linecap="round"
    />
    <path
      v-if="frame === 3"
      d="M666 281l4 5-4 5m7-12 4 5-4 5"
      fill="none"
      stroke="#aa8a72"
      stroke-width="2"
    />
    <path
      v-if="frame === 4 || frame === 6 || frame === 8"
      d="M493 236l9 4m-6-14 9 1"
      fill="none"
      stroke="#b88a79"
      stroke-width="2.7"
      stroke-linecap="round"
    />

    <!-- Foreground card table -->
    <g stroke="#433239" stroke-width="3" stroke-linejoin="round">
      <path fill="#8f6553" d="M0 333Q179 310 345 345Q431 359 455 404H0Z" />
      <path fill="#527a68" d="M0 320Q206 301 351 333Q421 349 433 385Q206 342 0 363Z" />
      <g fill="#fff6df" transform="translate(306 328) rotate(12)">
        <rect width="23" height="32" rx="3" />
        <rect x="15" y="-6" width="23" height="32" rx="3" transform="rotate(9 22 8)" />
      </g>
      <path d="M332 332l4 5-4 5-4-5Z" fill="#b36668" stroke="none" />
    </g>

    <!-- Final chew/swallow cue + Defeat banner -->
    <text v-if="showGulpText" x="458" y="160" font-family="sans-serif" font-weight="700" font-size="22" fill="#514148">파.</text>

    <g v-if="showBanner" transform="translate(400 53)" font-family="system-ui, sans-serif" pointer-events="none">
      <path d="M-127 0l13 3m-7-25 9 7M126 0l-13 3m7-25-9 7" stroke="#ac4d53" stroke-width="4" fill="none" stroke-linecap="round" />
      <text y="20" text-anchor="middle" font-size="48" font-weight="900" fill="#fff4e0" stroke="#59353d" stroke-width="16" stroke-linejoin="round" paint-order="stroke">{{ bannerText }}</text>
      <text y="20" text-anchor="middle" font-size="48" font-weight="900" fill="#a73947" stroke="#fff4e0" stroke-width="9" stroke-linejoin="round" paint-order="stroke">{{ bannerText }}</text>
    </g>
  </svg>
</template>

<style scoped>
.hat-drop-stage {
  width: 100%;
  height: auto;
  display: block;
  border-radius: 10px;
  border: 1px solid #d7be8e66;
  background: #f9f0de;
}
</style>
