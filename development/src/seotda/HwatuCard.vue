<script setup lang="ts">
import { computed } from 'vue'
import { hwatuImageUrl, KIND_META, MONTH_META } from './seotdaArt'
import type { SeotdaCard } from './seotdaRules'

const props = defineProps<{
  card: SeotdaCard | null
  hidden?: boolean
  size?: 'sm' | 'md'
}>()

const faceVisible = computed(() => !props.hidden && props.card !== null)
const imageSrc = computed(() => {
  if (!faceVisible.value) return hwatuImageUrl('back')
  return hwatuImageUrl(props.card!.code)
})
const monthInfo = computed(() => (faceVisible.value ? MONTH_META[props.card!.month] : null))
const kindInfo = computed(() => (faceVisible.value ? KIND_META[props.card!.kind] : null))
const ariaLabel = computed(() => (faceVisible.value ? props.card!.label : '비공개 화투 패'))
const captionText = computed(() => {
  if (!faceVisible.value || !props.card || !kindInfo.value) return ''
  return props.size === 'sm'
    ? `${props.card.month}${kindInfo.value.badge}`
    : `${props.card.month}월 ${kindInfo.value.label}`
})
</script>

<template>
  <div class="hwatu-unit" :class="[size ?? 'md', faceVisible ? 'kind-' + card!.kind : '']">
    <div
      class="hwatu"
      :class="[
        size ?? 'md',
        faceVisible ? 'face' : 'back',
        faceVisible ? 'kind-' + card!.kind : '',
        imageSrc ? 'has-img' : '',
      ]"
      role="img"
      :aria-label="ariaLabel"
      :style="monthInfo ? { '--accent': monthInfo.accent } : undefined"
    >
      <img v-if="imageSrc" class="slot-img" :src="imageSrc" alt="" draggable="false" />
      <template v-else-if="faceVisible && card && monthInfo && kindInfo">
        <span class="month-num" aria-hidden="true">{{ card.month }}</span>
        <span class="kind-pill" aria-hidden="true">{{ kindInfo.badge }}</span>
        <span class="symbol" aria-hidden="true">{{ monthInfo.symbol }}</span>
        <span class="flower" aria-hidden="true">{{ monthInfo.flower }}</span>
      </template>
      <div v-else class="back-pattern" aria-hidden="true" />
    </div>
    <span v-if="captionText" class="hwatu-caption" aria-hidden="true">{{ captionText }}</span>
  </div>
</template>

<style scoped>
.hwatu-unit {
  display: inline-grid;
  justify-items: center;
  gap: 4px;
  flex: none;
}
.hwatu {
  box-sizing: border-box;
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  width: clamp(76px, 11vw, 100px);
  aspect-ratio: 2 / 3;
  border-radius: 7px;
  overflow: hidden;
  flex: none;
  user-select: none;
  animation: deal-hwatu 150ms ease-out;
}
.hwatu.sm {
  width: clamp(42px, 5.4vw, 54px);
  border-radius: 5px;
}
@keyframes deal-hwatu {
  from { opacity: 0.65; transform: translateY(-3px); }
}
.slot-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}
.hwatu.has-img {
  background: transparent;
  border: 0;
  padding: 0;
  box-shadow: none;
  filter: drop-shadow(0 3px 5px #0008);
  overflow: visible;
}
.hwatu-caption {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 8px;
  font-size: 0.82rem;
  font-weight: 800;
  line-height: 1.2;
  color: #f7f3e0;
  background: #0d1d1be8;
  border: 1px solid #ffffff2e;
  white-space: nowrap;
}
.sm .hwatu-caption {
  padding: 1px 5px;
  font-size: 0.7rem;
}
.kind-gwang .hwatu-caption {
  color: #ffe28c;
  background: #5c1916e8;
  border-color: #f2cc76b0;
}
.kind-yeol .hwatu-caption {
  color: #a8f0d3;
  background: #143f33e8;
  border-color: #6cc9a480;
}
.kind-tti .hwatu-caption {
  color: #ffd5dd;
  background: #3d1d26e8;
  border-color: #d8839480;
}
.face {
  background: linear-gradient(180deg, #fcf4e0 0%, #f1e0bb 100%);
  border: 2px solid #962c27;
  box-shadow: 0 2px 5px #0007;
  color: #1c2220;
  padding: 3px 4px;
}
.face.kind-gwang {
  border-color: #d69c2c;
  box-shadow: 0 0 0 1px #f5cf6e66, 0 2px 6px #0008;
}
.face.kind-yeol {
  border-color: #347561;
}
.month-num {
  position: absolute;
  top: 2px;
  left: 4px;
  font-size: 13px;
  font-weight: 800;
  line-height: 1;
  color: #201a16;
  font-variant-numeric: tabular-nums;
}
.sm .month-num { font-size: 11px; }
.kind-pill {
  position: absolute;
  top: 2px;
  right: 3px;
  padding: 1px 4px;
  border-radius: 4px;
  font-size: 9px;
  font-weight: 800;
  line-height: 1.1;
  color: #fff8e8;
  background: #8e2929;
}
.kind-gwang .kind-pill { background: #c8332b; box-shadow: 0 0 0 1px #f3cd6d; }
.kind-yeol .kind-pill { background: #236853; }
.kind-tti .kind-pill { background: #8f3548; }
.symbol {
  margin: auto;
  padding-top: 8px;
  font-size: 21px;
  font-weight: 700;
  line-height: 1;
  color: var(--accent, #8f2d2d);
  font-family: Georgia, serif;
}
.sm .symbol { font-size: 17px; padding-top: 6px; }
.flower {
  text-align: center;
  font-size: 9px;
  font-weight: 700;
  line-height: 1.1;
  color: #463a2c;
  white-space: nowrap;
}
.sm .flower { font-size: 8px; }
.back {
  background: #7d191b;
  border: 2px solid #d5b272;
  box-shadow: 0 2px 5px #0008;
  padding: 3px;
}
.back-pattern {
  width: 100%;
  height: 100%;
  border-radius: 3px;
  border: 1px solid #d5b27280;
  background:
    radial-gradient(circle at 50% 50%, #b53430 0 22%, transparent 24%),
    repeating-linear-gradient(45deg, #621215 0 4px, #891f22 4px 8px);
}
</style>
