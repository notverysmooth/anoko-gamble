<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useId } from 'vue'
import DealerPortrait from '../blackjack/DealerPortrait.vue'
import type { Equipped } from '../blackjack/blackjackCatalog'
import { claimSceneEvent, SCENE_LINES } from '../blackjack/blackjackEffects'
import type { PokerRound } from './pokerEngine'
import type { PokerReviewResult } from './pokerReview'
import type { PokerWorkerRequest, PokerWorkerResponse } from './pokerReview.worker'
import PokerReviewWorker from './pokerReview.worker.ts?worker&inline'

const props = defineProps<{
  round: PokerRound
  equipped: Equipped
  reduced: boolean
  running: boolean
}>()

const panelId = useId()
const expanded = ref(false)
const panel = ref<HTMLElement>()
const runningCalc = ref(false)
const cancelled = ref(false)
const failed = ref(false)
const progressDone = ref(0)
const progressTotal = ref(32)
const result = ref<PokerReviewResult | null>(null)
const playingScene = ref(false)
const sceneKey = ref(0)
let worker: Worker | undefined

const digits = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 })
const pctDigits = new Intl.NumberFormat('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 2 })

function formatChips(n: number): string {
  return digits.format(Math.round(n * 100) / 100)
}

function formatPct(rate: number): string {
  return pctDigits.format(rate * 100) + '%'
}

function cardsForMask(mask: number): string {
  const picked: string[] = []
  for (let i = 0; i < 5; i++) {
    if ((mask & (1 << i)) !== 0) {
      const c = props.round.initialHand[i]!
      picked.push(`${c.rank}${c.suit}`)
    }
  }
  return picked.length ? picked.join(' · ') : '보관 없음 (5장 교체)'
}

const verdict = computed(() => {
  const r = result.value
  if (!r) return ''
  if (r.isOptimal) {
    return r.bestMasks.length > 1
      ? `공동 최적 보관(${r.bestMasks.length}가지) 중 하나와 일치`
      : '최적 보관과 일치'
  }
  return `기대값 우위 보관 존재 · 평균 반환 차 +${formatChips(r.evGapChips)}칩`
})

const portraitPose = computed(() => {
  if (playingScene.value) return 'scene_review_calc'
  if (result.value && !result.value.isOptimal && result.value.evGapChips >= 0.5) return 'paperwork_dispute'
  return 'dealer_ready'
})

const speechLine = computed(() => {
  if (playingScene.value) return SCENE_LINES.scene_review_calc
  if (result.value && !result.value.isOptimal && result.value.evGapChips >= 0.5) return '치리치리.'
  return '파파.'
})

function stopWorker() {
  worker?.terminate()
  worker = undefined
  runningCalc.value = false
}

function cancelCalc() {
  if (!runningCalc.value) return
  stopWorker()
  cancelled.value = true
  playingScene.value = false
}

function reveal() {
  void nextTick(() => panel.value?.scrollIntoView({ block: 'nearest' }))
}

function startScene() {
  if (claimSceneEvent('poker-review:' + props.round.id)) {
    sceneKey.value++
    playingScene.value = true
  }
}

function onSceneDone() {
  if (!props.reduced) playingScene.value = false
}

function startCalc() {
  stopWorker()
  failed.value = false
  cancelled.value = false
  progressDone.value = 0
  progressTotal.value = 32
  runningCalc.value = true
  try {
    const job = new PokerReviewWorker()
    worker = job
    job.onmessage = (event: MessageEvent<PokerWorkerResponse>) => {
      if (worker !== job) return
      const msg = event.data
      if (msg.type === 'progress') {
        progressDone.value = msg.done
        progressTotal.value = msg.total
      } else if (msg.type === 'done') {
        result.value = msg.result
        stopWorker()
        reveal()
      }
    }
    job.onerror = () => {
      if (worker !== job) return
      failed.value = true
      stopWorker()
    }
    const payload: PokerWorkerRequest = {
      type: 'start',
      initialHand: props.round.initialHand,
      playedMask: props.round.holdMask,
      bet: props.round.bet,
      paytableVersion: props.round.paytableVersion,
    }
    job.postMessage(payload)
  } catch {
    failed.value = true
    stopWorker()
  }
}

function toggle() {
  expanded.value = !expanded.value
  if (!expanded.value) {
    stopWorker()
    playingScene.value = false
    return
  }
  startScene()
  if (!result.value && !runningCalc.value) startCalc()
  reveal()
}

onBeforeUnmount(stopWorker)
</script>

<template>
  <div class="review">
    <button type="button" :aria-expanded="expanded" :aria-controls="panelId" @click="toggle">아노코의 복기</button>
    <section :id="panelId" v-show="expanded" ref="panel" class="review-panel" aria-label="포커 복기 결과">
      <div v-if="expanded" class="review-header">
        <div class="review-portrait">
          <DealerPortrait
            :pose="portraitPose"
            :play-key="sceneKey"
            :equipped="equipped"
            :reduced="reduced"
            :running="running && expanded"
            @done="onSceneDone"
          />
        </div>
        <div class="review-copy">
          <p class="speech-tag">{{ speechLine }}</p>
          <div v-if="runningCalc" class="calc-row" role="status">
            <span>32가지 보관 조합 계산 중… ({{ progressDone }}/{{ progressTotal }})</span>
            <button type="button" class="mini-btn" @click="cancelCalc">취소</button>
          </div>
          <div v-else-if="cancelled" class="calc-row" role="status">
            <span>복기 계산을 취소했습니다.</span>
            <button type="button" class="mini-btn" @click="startCalc">다시 계산</button>
          </div>
          <div v-else-if="failed" class="calc-row" role="status">
            <span>복기를 불러오지 못했습니다.</span>
            <button type="button" class="mini-btn" @click="startCalc">재시도</button>
          </div>
          <p v-else-if="result" class="verdict" role="status">{{ verdict }}</p>
        </div>
      </div>

      <div v-if="result" class="comparison">
        <p class="at-decision">
          최초 5장: {{ round.initialHand.map(c => c.rank + c.suit).join(' ') }} · 베팅 {{ round.bet.toLocaleString('ko-KR') }}칩
        </p>
        <div class="compare-grid">
          <div class="compare-card" :class="{ best: result.isOptimal }">
            <div class="compare-title">
              <strong>내 선택</strong>
              <span v-if="result.isOptimal" class="tag">최적</span>
            </div>
            <p class="hold-cards">{{ cardsForMask(result.playedMask) }}</p>
            <dl class="metrics">
              <div><dt>당첨 확률</dt><dd>{{ formatPct(result.played.winRate) }}</dd></div>
              <div><dt>평균 반환</dt><dd>{{ formatChips(result.played.evChips) }}칩</dd></div>
              <div><dt>기대 배수</dt><dd>×{{ formatChips(result.played.evMultiplier) }}</dd></div>
            </dl>
          </div>

          <div class="compare-card best">
            <div class="compare-title">
              <strong>{{ result.bestMasks.length > 1 ? `공동 최적 보관 (${result.bestMasks.length}가지)` : '최적 보관' }}</strong>
              <span class="tag">최고 EV</span>
            </div>
            <ul class="best-list">
              <li v-for="m in result.bestMasks" :key="m">
                {{ cardsForMask(m) }}
                <small v-if="m === result.playedMask">(내 선택)</small>
              </li>
            </ul>
            <dl class="metrics">
              <div><dt>당첨 확률</dt><dd>{{ formatPct(result.best.winRate) }}</dd></div>
              <div><dt>평균 반환</dt><dd>{{ formatChips(result.best.evChips) }}칩</dd></div>
              <div><dt>기대 배수</dt><dd>×{{ formatChips(result.best.evMultiplier) }}</dd></div>
            </dl>
          </div>
        </div>
        <p class="basis">
          최초 5장 제외 47장 기준 32가지 보관 전수 계산(총 {{ result.totalCombosEvaluated.toLocaleString('ko-KR') }}조합) · 지급표 {{ result.paytableVersion }}
        </p>
      </div>
    </section>
  </div>
</template>

<style scoped>
.review { margin-top: 8px; }
.review-panel {
  margin-top: 7px;
  padding: 10px 12px;
  border: 1px solid #ffffff28;
  border-radius: 9px;
  background: #202d2b;
}
.review-panel p, .review-panel dl, .review-panel dd, .review-panel ul { margin: 0; }
.review-header { display: flex; align-items: center; gap: 12px; min-height: 76px; }
.review-portrait { width: 84px; height: 84px; flex: none; }
.review-copy { display: grid; gap: 4px; min-width: 0; flex: 1; }
.speech-tag {
  display: inline-block;
  width: fit-content;
  padding: 2px 8px;
  border-radius: 9px;
  background: #142a26;
  color: #fff0c4;
  font-size: 0.8rem;
  font-weight: 700;
}
.calc-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-size: 0.85rem; }
.mini-btn { min-height: 28px !important; padding: 3px 9px !important; font-size: 0.78rem !important; }
.verdict { color: var(--ink); font-weight: 650; font-size: 0.9rem; }
.comparison { margin-top: 9px; display: grid; gap: 7px; }
.at-decision, .basis { font-size: 0.78rem; color: var(--muted); }
.compare-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 8px;
}
.compare-card {
  display: grid;
  gap: 6px;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid #ffffff26;
  background: #182523;
}
.compare-card.best { border-color: #f2cc76b0; }
.compare-title { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 0.84rem; }
.tag {
  font-size: 0.7rem;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 8px;
  background: #f2cc76;
  color: #1f241c;
}
.hold-cards { font-size: 0.86rem; font-weight: 700; color: #fff0c8; }
.best-list {
  list-style: none;
  padding: 0;
  display: grid;
  gap: 2px;
  font-size: 0.84rem;
  font-weight: 700;
  color: #fff0c8;
}
.best-list small { font-weight: 400; color: var(--muted); margin-left: 4px; }
.metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 4px;
}
.metrics div {
  padding: 4px 6px;
  border-radius: 5px;
  background: #121d1b;
}
.metrics dt { font-size: 0.7rem; color: var(--muted); }
.metrics dd { font-size: 0.82rem; font-weight: 700; color: var(--gold); font-variant-numeric: tabular-nums; }
</style>
