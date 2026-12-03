<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useId } from 'vue'
import DealerPortrait from './DealerPortrait.vue'
import type { Equipped } from './blackjackCatalog'
import { claimSceneEvent, SCENE_LINES } from './blackjackEffects'
import type { PlayerDecision, PlayerMove, Round } from './blackjackEngine'
import { CLOSE_CALL, type DecisionReview, type DecisionSnapshot } from './blackjackReview'
import ReviewWorker from './blackjackReview.worker.ts?worker&inline'

const props = defineProps<{
  round: Round & { decisions: PlayerDecision[] }
  equipped: Equipped
  reduced: boolean
  running: boolean
}>()
const labels: Record<PlayerMove, string> = { HIT: '히트', STAND: '스탠드', DOUBLE: '더블' }
const actions = ['HIT', 'STAND', 'DOUBLE'] as const
const digits = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 })
const panelId = useId()
const expanded = ref(false)
const panel = ref<HTMLElement>()
const result = ref<DecisionReview | null>()
const failed = ref(false)
const playingScene = ref(false)
const sceneKey = ref(0)
let worker: Worker | undefined

const verdict = computed(() => {
  const current = result.value
  if (!current) return ''
  if (current.gap === 0) {
    return props.round.result === 'loss'
      ? '최적 선택과 일치 · 실제 결과 패배'
      : '최적 선택과 일치'
  }
  if (current.gap < CLOSE_CALL) return '근소한 차이 · 기대값 차 1% 미만'
  const best = labels[current.best]
  return props.round.result === 'win'
    ? `기대값 권장: ${best} · 실제 결과 승리`
    : `기대값 권장: ${best}`
})

const portraitPose = computed(() => {
  if (playingScene.value) return 'scene_review_calc'
  if (result.value && result.value.gap >= CLOSE_CALL) return 'paperwork_dispute'
  return 'dealer_ready'
})

const speechLine = computed(() => {
  if (playingScene.value) return SCENE_LINES.scene_review_calc
  if (result.value && result.value.gap >= CLOSE_CALL) return '치리치리.'
  return '파파.'
})

const rows = computed(() => {
  const current = result.value
  return current ? actions.flatMap(action => {
    const value = current.values[action]
    return value === undefined ? [] : [{ action, value }]
  }) : []
})
function formatReturn(units: number) {
  const net = Math.round(units * props.round.initialBet * 100) / 100
  return (net > 0 ? '+' : '') + digits.format(net)
}
function stop() {
  worker?.terminate()
  worker = undefined
  playingScene.value = false
}
function reveal() {
  void nextTick(() => panel.value?.scrollIntoView({ block: 'nearest' }))
}
function startScene() {
  if (claimSceneEvent('review:' + props.round.id)) {
    sceneKey.value++
    playingScene.value = true
  }
}
function onSceneDone() {
  if (!props.reduced) playingScene.value = false
}
function start() {
  failed.value = false
  const dealerUp = props.round.dealerCards[0]!.rank
  const snapshots: DecisionSnapshot[] = props.round.decisions.map((decision, index) => ({
    action: decision.action,
    canDouble: decision.canDouble,
    player: props.round.playerCards.slice(0, index + 2).map(card => card.rank),
    dealerUp,
  }))
  try {
    const job = new ReviewWorker()
    worker = job
    job.onmessage = (event: MessageEvent<DecisionReview | null>) => {
      if (worker !== job) return
      result.value = event.data
      worker?.terminate()
      worker = undefined
      reveal()
    }
    job.onerror = () => {
      if (worker !== job) return
      failed.value = true
      stop()
    }
    job.postMessage(snapshots)
  } catch {
    failed.value = true
    stop()
  }
}
function toggle() {
  expanded.value = !expanded.value
  if (!expanded.value) { stop(); return }
  startScene()
  if (result.value === undefined) start()
  reveal()
}
onBeforeUnmount(stop)
</script>

<template>
  <div class="review">
    <button type="button" :aria-expanded="expanded" :aria-controls="panelId" @click="toggle">아노코의 복기</button>
    <section :id="panelId" v-show="expanded" ref="panel" class="review-panel" aria-label="복기 결과">
      <div v-if="expanded" class="review-header">
        <div class="review-portrait">
          <DealerPortrait :pose="portraitPose" :play-key="sceneKey"
            :equipped="equipped" :reduced="reduced" :running="running && expanded" @done="onSceneDone" />
        </div>
        <div class="review-copy">
          <p class="speech-tag">{{ speechLine }}</p>
          <p v-if="failed" role="status">복기를 불러오지 못했습니다. 닫았다가 다시 열면 재시도할 수 있습니다.</p>
          <p v-else-if="result === undefined" role="status">계산 중입니다.</p>
          <p v-else-if="result === null" role="status">복기할 선택이 없습니다.</p>
          <p v-else class="verdict" role="status">{{ verdict }}</p>
        </div>
      </div>
      <div v-if="result && result.gap > 0" class="comparison">
        <p class="at-decision">{{ result.index + 1 }}번째 선택 · 내 카드 {{ result.snapshot.player.join(' + ') }} · 딜러 공개 카드 {{ result.snapshot.dealerUp }}</p>
        <dl>
          <div v-for="row in rows" :key="row.action" :class="{ best: row.action === result.best }">
            <dt>
              {{ labels[row.action] }}
              <small v-if="row.action === result.snapshot.action">내 선택</small>
              <small v-else-if="row.action === result.best && result.gap >= CLOSE_CALL">기대값 우위</small>
            </dt>
            <dd>{{ formatReturn(row.value) }}칩</dd>
          </div>
        </dl>
        <p class="basis">새 6덱에서 당시 공개된 카드 기준 평균 순손익</p>
      </div>
    </section>
  </div>
</template>

<style scoped>
.review { margin-top:8px; }
.review-panel { margin-top:7px; padding:10px 12px; border:1px solid #ffffff28; border-radius:9px; background:#202d2b; }
.review-panel p,.review-panel dl,.review-panel dd { margin:0; }
.review-header { display:flex; align-items:center; gap:12px; min-height:76px; }
.review-portrait { width:84px; height:84px; flex:none; }
.review-copy { display:grid; gap:4px; min-width:0; }
.speech-tag { display:inline-block; width:fit-content; padding:2px 8px; border-radius:9px; background:#142a26; color:#fff0c4; font-size:.8rem; font-weight:700; }
.verdict { color:var(--ink); font-weight:650; font-size:.9rem; }
.comparison { margin-top:8px; }
.at-decision,.basis { font-size:.79rem; color:var(--muted); }
.review-panel dl { display:flex; flex-wrap:wrap; gap:5px; margin:6px 0; }
.review-panel dl div { flex:1 0 auto; padding:5px 8px; border:1px solid #ffffff26; border-radius:6px; }
.review-panel dl div.best { border-color:#f2cc76b0; }
.review-panel dt { display:flex; gap:5px; align-items:baseline; font-size:.81rem; }
.review-panel dt small { color:var(--muted); }
.review-panel dd { font-weight:700; font-variant-numeric:tabular-nums; color:var(--gold); }
</style>
