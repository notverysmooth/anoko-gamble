<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { art, spriteStyle } from './blackjackArt'
import type { Equipped } from './blackjackCatalog'

type Anchor = [number, number, number] // center X, center Y, width in percentages of the source frame
type Fit = { head?: Anchor | null; eyes?: Anchor | null }
const fits: Record<string, (Fit | null)[]> = {
  dealer_ready: [{ head: [52, 4, 31], eyes: [53, 27, 27] }],
  entry_hide_phone: [{ head: [49, 4, 31], eyes: [49, 30, 28] }],
  thinking_peek: [{ head: [51, 4, 31], eyes: [52, 30, 27] }],
  player_blackjack: [{ head: [48, 4, 31], eyes: [47, 28, 28] }],
  player_bust: [{ head: [49, 3, 31], eyes: [50, 28, 28] }],
  dealer_bust: [{ head: [48, 3, 31], eyes: [48, 27, 28] }],
  serious_tie: [{ head: [49, 3, 31], eyes: [50, 29, 27] }],
  paperwork_dispute: [{ head: [49, 3, 31], eyes: [49, 26, 28] }],
  legacy_idle: [
    { head: [58, 8, 39], eyes: [60, 28, 35] },
    { head: [55, 8, 39], eyes: [56, 28, 35] },
    { head: [57, 8, 39], eyes: [56, 29, 35] },
    { head: [58, 8, 39], eyes: [59, 28, 35] },
  ],
  legacy_phone: [
    { head: [57, 13, 35], eyes: [59, 33, 32] },
    { head: [57, 13, 35], eyes: [59, 32, 32] },
    { head: [57, 14, 35], eyes: [61, 32, 32] },
  ],
  legacy_chair_spin: [{ head: [53, 6, 39], eyes: [54, 24, 34] }, null, null, null],
  scene_coin_buy: [
    { head: [43, 14, 34], eyes: [42, 41, 38] },
    { head: [44, 12, 34], eyes: [44, 39, 38] },
    null,
    { head: [43, 14, 34], eyes: [42, 41, 38] },
  ],
  scene_bar_exchange: [
    { head: [43, 9, 34], eyes: [42, 37, 38] },
    { head: [38, 17, 34], eyes: [38, 46, 38] },
    { head: [37, 21, 34], eyes: [38, 50, 38] },
    { head: [44, 10, 34], eyes: null },
  ],
  scene_bond_stamp: [
    { head: [44, 8, 34], eyes: [44, 34, 38] },
    { head: [45, 7, 33], eyes: [45, 31, 38] },
    { head: [44, 11, 34], eyes: null },
    { head: [45, 7, 33], eyes: [45, 31, 38] },
  ],
  scene_vault_tier: [
    { head: [50, 21, 28], eyes: null },
    { head: [50, 21, 28], eyes: null },
    { head: [52, 21, 28], eyes: null },
    { head: [57, 19, 28], eyes: null },
  ],
  scene_review_calc: [
    { head: [46, 19, 30], eyes: [45, 46, 34] },
    { head: [46, 20, 30], eyes: [46, 47, 34] },
    { head: [46, 17, 30], eyes: [45, 43, 34] },
    { head: [49, 15, 30], eyes: [49, 41, 34] },
  ],
}

const props = defineProps<{
  pose: string
  reduced: boolean
  running: boolean
  equipped: Equipped
  playKey?: string | number
}>()
const emit = defineEmits<{ done: [] }>()
const frame = ref(0)
let timer: number | undefined

function currentAsset() {
  return art.get(props.pose) as { durationsMs?: number[]; playMode?: string; reducedFrame?: number } | undefined
}

function schedule() {
  const asset = currentAsset()
  const frames = asset?.durationsMs
  if (!frames || !props.running) return
  if (props.reduced) {
    frame.value = asset?.playMode === 'once' ? (asset.reducedFrame ?? frames.length - 1) : 0
    return
  }
  const wait = frames[frame.value] ?? 120
  timer = window.setTimeout(() => {
    if (asset?.playMode === 'once') {
      if (frame.value + 1 < frames.length) {
        frame.value += 1
        schedule()
      } else {
        emit('done')
      }
      return
    }
    frame.value = (frame.value + 1) % frames.length
    schedule()
  }, wait)
}

watch(() => [props.pose, props.playKey, props.reduced, props.running] as const, ([pose, playKey, reduced], previous) => {
  clearTimeout(timer)
  const asset = currentAsset()
  const changed = pose !== previous?.[0] || playKey !== previous?.[1]
  if (reduced) {
    frame.value = asset?.playMode === 'once' ? (asset.reducedFrame ?? (asset.durationsMs?.length ?? 1) - 1) : 0
  } else if (changed || previous?.[2]) {
    frame.value = 0
  }
  schedule()
}, { immediate: true })

onBeforeUnmount(() => clearTimeout(timer))
const fit = computed(() => fits[props.pose]?.[frame.value] ?? null)
function overlay(id: string, anchor: Anchor) {
  return { ...spriteStyle(id), left: anchor[0] + '%', top: anchor[1] + '%', width: anchor[2] + '%' }
}
</script>

<template>
  <div class="portrait" :data-pose="pose" :data-frame="frame" aria-hidden="true">
    <Transition name="portrait" :css="running && !reduced">
      <div :key="pose + ':' + (playKey ?? '')" class="portrait-layer">
        <div class="portrait-frame">
          <div class="art" :style="spriteStyle(pose, frame)" />
          <div v-if="fit?.head && equipped.head" class="wearable art" :style="overlay(equipped.head, fit.head)" />
          <div v-if="fit?.eyes && equipped.eyes" class="wearable art" :style="overlay(equipped.eyes, fit.eyes)" />
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.portrait { position:relative; height:100%; width:100%; }
.portrait-layer { position:absolute; inset:0; display:flex; justify-content:center; align-items:end; container-type:size; }
.portrait-frame { position:relative; height:100%; width:fit-content; }
.art { background-repeat:no-repeat; }
.portrait-frame > .art:first-child { height:100cqh; }
.wearable { position:absolute; transform:translate(-50%,-50%); }
.portrait-enter-active,.portrait-leave-active { transition:opacity 150ms ease; }
.portrait-enter-from,.portrait-leave-to { opacity:0; }
</style>
