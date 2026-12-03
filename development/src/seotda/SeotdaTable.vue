<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { describePlayerRead } from '../ai/adaptiveAi'
import DealerPortrait from '../blackjack/DealerPortrait.vue'
import { tableArt } from '../blackjack/blackjackArt'
import type { Equipped } from '../blackjack/blackjackCatalog'
import type { Game, GameId, Move } from '../blackjack/blackjackEngine'
import HwatuCard from './HwatuCard.vue'
import MobPortrait from './MobPortrait.vue'
import MobAvatar from '../mob/MobAvatar.vue'
import MobReaction from '../mob/MobReaction.vue'
import { mobSpeech, useTableReactions } from '../mob/mobReactions'
import FrameScene from '../scenes/FrameScene.vue'
import type { MobOutfit, MobPose as AvatarPose } from '../mob/mobWardrobe'
import type { MobPose } from './seotdaArt'
import type { SeotdaBetAction } from './seotdaAi'
import {
  actionCost,
  allowedSeotdaActions,
  isBettingPhase,
  resolvedSeatHand,
  seotdaMaxContribution,
  validSeotdaAnte,
  type SeotdaRound,
  type SeotdaSeatState,
} from './seotdaEngine'
import {
  bestPairFrom3,
  evaluate3CardCombos,
  evaluateSeotdaHand,
  rankLabel,
  SEOTDA_CONFIG,
  SEOTDA_SEATS,
  type SeatId,
  type SeotdaMode,
} from './seotdaRules'

const props = defineProps<{
  game: Game
  locked: boolean
  readOnly: boolean
  equipped: Equipped
  reduced: boolean
  running: boolean
  activeGame: GameId | null
  betCap: number
  tierName: string
  totalWealth: number
}>()

const emit = defineEmits<{
  move: [Move]
  jump: [GameId]
}>()

const selectedMode = ref<SeotdaMode>('2card')
const selectedAnte = ref<number>(SEOTDA_CONFIG.anteOptions[0] ?? 10)
const pickedPair = ref<[number, number]>([0, 1])

const round = computed(() => props.game.seotda.round)
const reactions = useTableReactions(round)
const tableStyle = { backgroundImage: `url("${tableArt}")` }
const money = (n: number) => n.toLocaleString('ko-KR')
const profit = (n: number) => (n > 0 ? '+' : '') + money(n)
const aiReadSummary = computed(() => describePlayerRead(props.game.aiMemory))

const otherGameActive = computed(() => props.activeGame !== null && props.activeGame !== 'seotda')
const otherGameLabel = computed(() => {
  if (props.activeGame === 'blackjack') return '블랙잭'
  if (props.activeGame === 'holdem') return '홀덤'
  return '5장 포커'
})

const visibleAnteOptions = computed(() => {
  const unlocked = SEOTDA_CONFIG.anteOptions.filter(a => seotdaMaxContribution(a) <= props.betCap)
  const nextLocked = SEOTDA_CONFIG.anteOptions.find(a => seotdaMaxContribution(a) > props.betCap)
  const list = nextLocked !== undefined ? [...unlocked, nextLocked] : unlocked
  if (list.length <= 6) return list
  return Array.from(new Set([list[0]!, ...list.slice(-5)])).sort((a, b) => a - b)
})

watch(
  () => [props.game.wallet, props.betCap, round.value?.id] as const,
  () => {
    if (round.value) return
    if (!validSeotdaAnte(selectedAnte.value, props.game.wallet, props.betCap)) {
      const firstValid = SEOTDA_CONFIG.anteOptions.find(a => validSeotdaAnte(a, props.game.wallet, props.betCap))
      if (firstValid !== undefined) selectedAnte.value = firstValid
    }
  },
  { immediate: true },
)

const playerSeat = computed(() => round.value?.seats[0] ?? null)

// Auto-highlight strongest 2-of-3 pair when entering SELECT_PAIR.
watch(
  () => [round.value?.id, round.value?.phase] as const,
  () => {
    const r = round.value
    if (r?.phase === 'SELECT_PAIR' && r.seats[0].cards.length === 3) {
      const c = r.seats[0].cards
      pickedPair.value = bestPairFrom3([c[0]!, c[1]!, c[2]!], false).pair
    }
  },
  { immediate: true },
)

const threeCardOptions = computed(() => {
  const seat = playerSeat.value
  if (!seat || seat.cards.length < 3) return null
  return evaluate3CardCombos([seat.cards[0]!, seat.cards[1]!, seat.cards[2]!])
})

const playerAllowed = computed<SeotdaBetAction[]>(() => {
  if (!round.value) return []
  return allowedSeotdaActions(round.value, 0)
})

const isPlayerTurn = computed(() => !!round.value && isBettingPhase(round.value.phase) && round.value.turnSeat === 0)
const isNpcTurn = computed(() => !!round.value && isBettingPhase(round.value.phase) && round.value.turnSeat !== null && round.value.turnSeat !== 0)
const canFastForward = computed(() => {
  const r = round.value
  return !!r && r.seats[0].folded && r.phase !== 'SETTLED'
})

let npcTimer: number | undefined
function clearNpcTimer() {
  clearTimeout(npcTimer)
  npcTimer = undefined
}

watch(
  () => [
    round.value?.id,
    round.value?.phase,
    round.value?.turnSeat,
    round.value?.log.length,
    props.locked,
    props.readOnly,
    props.running,
    props.reduced,
  ] as const,
  () => {
    clearNpcTimer()
    if (!isNpcTurn.value || props.locked || props.readOnly || !props.running) return
    const delay = props.reduced
      ? 60
      : SEOTDA_CONFIG.npcDelayMs.min
        + Math.floor(Math.random() * (SEOTDA_CONFIG.npcDelayMs.max - SEOTDA_CONFIG.npcDelayMs.min + 1))
    npcTimer = window.setTimeout(() => {
      npcTimer = undefined
      if (isNpcTurn.value && !props.locked && !props.readOnly && props.running) {
        emit('move', { type: 'STEP_SEOTDA_NPC' })
      }
    }, delay)
  },
  { immediate: true },
)
onBeforeUnmount(clearNpcTimer)

function isSeatRevealed(r: SeotdaRound, seat: SeotdaSeatState): boolean {
  if (seat.id === 0) return true
  if (r.phase === 'REMATCH_READY') return !seat.folded
  if (r.phase === 'SETTLED') return !!r.settlement?.revealed && !seat.folded
  return false
}

function seatHandText(r: SeotdaRound, seat: SeotdaSeatState): string | null {
  if (!isSeatRevealed(r, seat)) return null
  if (r.phase === 'REMATCH_READY' && r.rematchNotice?.evals[seat.id]) {
    return r.rematchNotice.evals[seat.id]!.name
  }
  if (r.phase === 'SETTLED' && r.settlement?.evals[seat.id]) {
    return r.settlement.evals[seat.id]!.name
  }
  if (seat.cards.length === 1) return `${seat.cards[0]!.label} (1구 대기)`
  if (seat.cards.length === 2) {
    const ev = evaluateSeotdaHand(seat.cards[0]!, seat.cards[1]!)
    return ev.special ? `${ev.name} (기본 ${rankLabel(ev.baseRank)})` : ev.name
  }
  if (seat.cards.length >= 3) {
    const pair = r.phase === 'SELECT_PAIR' && seat.id === 0
      ? [seat.cards[pickedPair.value[0]]!, seat.cards[pickedPair.value[1]]!] as const
      : resolvedSeatHand(seat)
    const ev = evaluateSeotdaHand(pair[0], pair[1])
    return (r.phase === 'SELECT_PAIR' ? '선택: ' : '최고: ') + (ev.special ? `${ev.name} (기본 ${rankLabel(ev.baseRank)})` : ev.name)
  }
  return null
}

function seatStatusLabel(r: SeotdaRound, seat: SeotdaSeatState): string {
  if (r.phase === 'SETTLED' && r.settlement?.winners.includes(seat.id)) return '승리'
  if (seat.folded) return '다이'
  if (isBettingPhase(r.phase) && r.turnSeat === seat.id) return '차례'
  if (r.phase === 'SELECT_PAIR' && seat.id === 0) return '조합 선택'
  return '대기'
}

function actionLabel(act: SeotdaBetAction | null, paid: number): string {
  if (!act) return '앤티'
  switch (act) {
    case 'CHECK': return '체크'
    case 'CALL': return `콜 ${money(paid)}`
    case 'PPING': return `삥 ${money(paid)}`
    case 'QUARTER': return `쿼터 ${money(paid)}`
    case 'HALF': return `하프 ${money(paid)}`
    case 'DDADANG': return `따당 ${money(paid)}`
    case 'FOLD': return '다이'
  }
}

function actionTone(act: SeotdaBetAction | null): string {
  if (act === 'HALF' || act === 'DDADANG') return 'tone-hot'
  if (act === 'PPING' || act === 'QUARTER') return 'tone-warm'
  if (act === 'FOLD') return 'tone-fold'
  return 'tone-calm'
}

function npcSnap(id: 2 | 3) {
  const persona = id === 2 ? 'timid' : 'bluff'
  return round.value?.npcSnapshots?.[id] ?? {
    id: props.game.mobRoster[persona].id,
    name: props.game.mobRoster[persona].name,
    outfit: props.game.mobRoster[persona].outfit,
    chipsBefore: props.game.mobRoster[persona].chips,
    chipsAfter: props.game.mobRoster[persona].chips,
    busted: false,
  }
}

function npcChipsText(id: 2 | 3): string {
  const snap = npcSnap(id)
  if (round.value?.phase === 'SETTLED' && snap.busted) return '탈락!'
  const chips = round.value?.phase === 'SETTLED' && snap.chipsAfter !== undefined
    ? snap.chipsAfter
    : snap.chipsBefore
  return `${money(chips)}칩`
}

const playerMobName = computed(() => round.value?.playerName ?? props.game.mobWardrobe.playerName)
const playerMobOutfit = computed<MobOutfit>(() => round.value?.playerOutfit ?? props.game.mobWardrobe.outfit)

const sleeveSceneRound = ref<string | null>(null)
watch(round, (current, previous) => {
  if (current?.id !== previous?.id || current?.seats[0].folded) sleeveSceneRound.value = null
  if (!current || !previous || current.id !== previous.id || props.readOnly
    || current.mode !== '2card' || previous.phase !== 'BETTING_1'
    || current.seats[0].folded || previous.seats[0].cards.length !== 1
    || current.seats[0].cards.length !== 2 || !playerMobOutfit.value.scars.includes('arm_sling')) return
  sleeveSceneRound.value = current.id
})

function playerMobPose(r: SeotdaRound | null): AvatarPose {
  if (!r) return 'idle'
  if (r.seats[0].folded) return 'fold'
  if (r.phase === 'SETTLED') {
    if (r.settlement?.winners.includes(0)) return 'win'
    return 'bust'
  }
  if (r.turnSeat === 0 || r.phase === 'SELECT_PAIR') return 'thinking'
  const act = r.seats[0].lastAction
  if (act === 'HALF' || act === 'DDADANG' || act === 'PPING' || act === 'QUARTER') return 'raise'
  return 'idle'
}

function seatName(id: SeatId): string {
  if (id === 0) return playerMobName.value
  if (id === 1) return SEOTDA_SEATS[1].name
  return npcSnap(id).name
}

const lastCallout = computed(() => {
  const r = round.value
  const entry = r?.log.at(-1)
  if (!entry) return null
  return {
    seatName: seatName(entry.seat),
    text: actionLabel(entry.action, entry.paid),
    tone: actionTone(entry.action),
  }
})

const stageLabel = computed(() => {
  const r = round.value
  if (!r) return `${selectedMode.value === '3card' ? '3장 섯다' : '2장 섯다'} · 대기`
  const m = r.mode === '3card' ? '3장 섯다' : '2장 섯다'
  if (r.phase === 'BETTING_1') return `${m} · 1구 베팅`
  if (r.phase === 'BETTING_2') return `${m} · ${r.mode === '3card' ? '3구' : '2구'} 본 베팅`
  if (r.phase === 'SELECT_PAIR') return `${m} · 패 2장 선택`
  if (r.phase === 'REMATCH_READY') return `${m} · 재경기`
  return `${m} · 정산 완료`
})

function anokoPose(r: SeotdaRound | null): string {
  if (!r) return 'dealer_ready'
  const seat = r.seats[1]
  if (r.phase === 'SETTLED') {
    if (r.settlement?.winners.includes(1)) return 'player_blackjack'
    if (seat.folded) return 'player_bust'
    return 'dealer_ready'
  }
  if (r.phase === 'REMATCH_READY') return 'paperwork_dispute'
  if (seat.folded) return 'player_bust'
  if (r.turnSeat === 1) return 'thinking_peek'
  if (seat.lastAction === 'HALF' || seat.lastAction === 'DDADANG') return 'serious_tie'
  return 'dealer_ready'
}

function anokoSpeech(r: SeotdaRound | null): string {
  if (!r) return '파파!'
  const seat = r.seats[1]
  if (r.phase === 'SETTLED') {
    if (r.settlement?.winners.includes(1)) return '파야이야!'
    if (seat.folded) return '파파…'
    return '치리…'
  }
  if (r.phase === 'REMATCH_READY') return '치리치리!'
  if (seat.folded) return '파…'
  if (r.turnSeat === 1) return '파… 파파.'
  if (seat.lastAction === 'DDADANG' || seat.lastAction === 'HALF') return '파야이야!'
  if (seat.lastAction === 'PPING' || seat.lastAction === 'QUARTER') return '파야!'
  return '파파.'
}

function mobPose(r: SeotdaRound | null, seatId: 2 | 3): MobPose {
  if (!r) return 'idle'
  const seat = r.seats[seatId]
  if (r.phase === 'SETTLED') {
    if (r.settlement?.winners.includes(seatId)) return 'win'
    if (seat.folded) return 'fold'
    return 'idle'
  }
  if (seat.folded) return 'fold'
  if (r.turnSeat === seatId) return 'thinking'
  if (seat.lastAction === 'HALF' || seat.lastAction === 'DDADANG' || seat.lastAction === 'PPING' || seat.lastAction === 'QUARTER') {
    return 'raise'
  }
  return 'idle'
}

const rematchDescription = computed(() => {
  const notice = round.value?.rematchNotice
  if (!notice) return ''
  if (notice.reason === 'tie') {
    const names = notice.tiedSeats.map(seatName).join(', ')
    return `최고 족보 동률 (${rankLabel(notice.comparedRank)} · ${names})`
  }
  const triggerText = notice.triggers
    .map(t => `${seatName(t.seat)}의 ${t.kind === 'meong_gusa' ? '멍텅구리 구사' : '구사'} (비교 기준: ${rankLabel(t.comparedMaxRank)})`)
    .join(' · ')
  return `${triggerText} 발동`
})

const settlementHeadline = computed(() => {
  const s = round.value?.settlement
  if (!s) return ''
  const winners = s.winners.map(seatName).join(', ')
  switch (s.reason) {
    case 'fold_win': return `${winners} 단독 생존 승리 (패 비공개)`
    case 'amhaeng': return `${winners} 암행어사 특수 승리!`
    case 'ddangjabi': return `${winners} 땡잡이 특수 승리!`
    case 'tie_limit': return `재경기 상한 도달 · ${winners} 공동 분배`
    default: return s.winners.length > 1 ? `${winners} 공동 승리` : `${winners} 승리`
  }
})

function isCardPicked(idx: number): boolean {
  if (round.value?.phase !== 'SELECT_PAIR') return false
  return pickedPair.value[0] === idx || pickedPair.value[1] === idx
}

function togglePickedCard(idx: number) {
  if (round.value?.phase !== 'SELECT_PAIR') return
  const [a, b] = pickedPair.value
  if (idx === a || idx === b) return
  pickedPair.value = a < idx ? [a, idx] : [idx, a]
}

function btnCost(act: SeotdaBetAction): number {
  return round.value ? actionCost(round.value, 0, act) : 0
}
</script>

<template>
  <div class="seotda-wrap">
    <!-- Online Seotda 4-Side Diamond Table -->
    <div class="felt" :data-felt="equipped.table" :class="{ reduced }">
      <div class="texture" :style="tableStyle" aria-hidden="true" />

      <div class="arena-grid">
        <!-- NORTH: Seat 2 (Timid Mob) -->
        <article
          class="seat-card seat-north"
          :class="{
            active: round && isBettingPhase(round.phase) && round.turnSeat === 2,
            folded: round?.seats[2].folded || (round?.phase === 'SETTLED' && npcSnap(2).busted),
            winner: round?.phase === 'SETTLED' && round.settlement?.winners.includes(2),
          }"
          :aria-label="npcSnap(2).name + ' 좌석'"
        >
          <div class="seat-portrait-col">
            <MobReaction :cue="reactions[2]" :reduced="reduced" :running="running">
              <MobPortrait persona="timid" :pose="mobPose(round, 2)" :label="npcSnap(2).name" :outfit="npcSnap(2).outfit" />
            </MobReaction>
            <p class="seat-line">{{ mobSpeech(round, 2) }}</p>
          </div>
          <div class="seat-main">
            <div class="seat-head">
              <span class="seat-name">
                {{ npcSnap(2).name }}
                <em v-if="(round ? round.leadSeat : game.seotda.nextLeadSeat) === 2" class="lead-badge">선</em>
              </span>
              <span class="chip-stack-pill" :class="{ busted: round?.phase === 'SETTLED' && npcSnap(2).busted }">{{ npcChipsText(2) }}</span>
              <span v-if="round" class="status-pill">{{ seatStatusLabel(round, round.seats[2]) }}</span>
            </div>
            <div class="seat-cards">
              <template v-if="round">
                <HwatuCard
                  v-for="(c, idx) in round.seats[2].cards"
                  :key="idx"
                  :card="isSeatRevealed(round, round.seats[2]) ? c : null"
                  :hidden="!isSeatRevealed(round, round.seats[2])"
                  size="sm"
                />
              </template>
              <template v-else>
                <div class="card-slot" aria-hidden="true" />
                <div class="card-slot" aria-hidden="true" />
              </template>
            </div>
            <div v-if="round" class="seat-foot">
              <span class="act-badge" :class="actionTone(round.seats[2].lastAction)">{{ actionLabel(round.seats[2].lastAction, round.seats[2].lastPaid) }}</span>
              <span>투입 {{ money(round.seats[2].committed) }}</span>
            </div>
            <p v-if="round && seatHandText(round, round.seats[2])" class="hand-badge">{{ seatHandText(round, round.seats[2]) }}</p>
          </div>
        </article>

        <!-- WEST: Seat 1 (Anoko) -->
        <article
          class="seat-card seat-west"
          :class="{
            active: round && isBettingPhase(round.phase) && round.turnSeat === 1,
            folded: round?.seats[1].folded,
            winner: round?.phase === 'SETTLED' && round.settlement?.winners.includes(1),
          }"
          aria-label="아노코 좌석"
        >
          <div class="seat-head">
            <span class="seat-name">아노코<em v-if="(round ? round.leadSeat : game.seotda.nextLeadSeat) === 1" class="lead-badge">선</em></span>
            <span v-if="round" class="status-pill">{{ seatStatusLabel(round, round.seats[1]) }}</span>
          </div>
          <div class="side-body">
            <div class="anoko-box">
              <DealerPortrait :pose="anokoPose(round)" :reduced="reduced" :running="running" :equipped="equipped" />
            </div>
            <div class="seat-cards">
              <template v-if="round">
                <HwatuCard
                  v-for="(c, idx) in round.seats[1].cards"
                  :key="idx"
                  :card="isSeatRevealed(round, round.seats[1]) ? c : null"
                  :hidden="!isSeatRevealed(round, round.seats[1])"
                  size="sm"
                />
              </template>
              <template v-else>
                <div class="card-slot" aria-hidden="true" />
                <div class="card-slot" aria-hidden="true" />
              </template>
            </div>
          </div>
          <p class="seat-line">{{ anokoSpeech(round) }}</p>
          <div v-if="round" class="seat-foot">
            <span class="act-badge" :class="actionTone(round.seats[1].lastAction)">{{ actionLabel(round.seats[1].lastAction, round.seats[1].lastPaid) }}</span>
            <span>투입 {{ money(round.seats[1].committed) }}</span>
          </div>
          <p v-if="round && seatHandText(round, round.seats[1])" class="hand-badge">{{ seatHandText(round, round.seats[1]) }}</p>
        </article>

        <!-- CENTER: Oval Felt Pot & Live Action Callout -->
        <div class="pot-center">
          <span class="stage-pill">{{ stageLabel }}</span>
          <div class="pot-value">
            <template v-if="round">
              <small>총 팟</small>
              <strong>{{ money(round.pot) }}칩</strong>
            </template>
            <template v-else>
              <small>다음 선</small>
              <strong>{{ seatName(game.seotda.nextLeadSeat) }}</strong>
            </template>
          </div>
          <div v-if="round" class="pot-meta">
            <span>목표 {{ money(round.currentTarget) }}</span>
            <span>레이즈 {{ round.raiseCount }}/{{ SEOTDA_CONFIG.maxRaisesPerStage }}</span>
            <span v-if="round.rematchCount > 0" class="rematch-tag">재경기 {{ round.rematchCount }}/{{ SEOTDA_CONFIG.maxRematches }}</span>
          </div>
          <p v-if="lastCallout" class="callout-banner" :class="lastCallout.tone">
            {{ lastCallout.seatName }} · {{ lastCallout.text }}
          </p>
          <p class="ai-read-chip" title="플레이할수록 아노코와 모브가 성향을 학습합니다">{{ aiReadSummary }}</p>
        </div>

        <!-- EAST: Seat 3 (Bluff Mob) -->
        <article
          class="seat-card seat-east"
          :class="{
            active: round && isBettingPhase(round.phase) && round.turnSeat === 3,
            folded: round?.seats[3].folded || (round?.phase === 'SETTLED' && npcSnap(3).busted),
            winner: round?.phase === 'SETTLED' && round.settlement?.winners.includes(3),
          }"
          :aria-label="npcSnap(3).name + ' 좌석'"
        >
          <div class="seat-head">
            <span class="seat-name">
              {{ npcSnap(3).name }}
              <em v-if="(round ? round.leadSeat : game.seotda.nextLeadSeat) === 3" class="lead-badge">선</em>
            </span>
            <span class="chip-stack-pill" :class="{ busted: round?.phase === 'SETTLED' && npcSnap(3).busted }">{{ npcChipsText(3) }}</span>
            <span v-if="round" class="status-pill">{{ seatStatusLabel(round, round.seats[3]) }}</span>
          </div>
          <div class="side-body">
            <MobReaction :cue="reactions[3]" :reduced="reduced" :running="running">
              <MobPortrait persona="bluff" :pose="mobPose(round, 3)" :label="npcSnap(3).name" :outfit="npcSnap(3).outfit" />
            </MobReaction>
            <div class="seat-cards">
              <template v-if="round">
                <HwatuCard
                  v-for="(c, idx) in round.seats[3].cards"
                  :key="idx"
                  :card="isSeatRevealed(round, round.seats[3]) ? c : null"
                  :hidden="!isSeatRevealed(round, round.seats[3])"
                  size="sm"
                />
              </template>
              <template v-else>
                <div class="card-slot" aria-hidden="true" />
                <div class="card-slot" aria-hidden="true" />
              </template>
            </div>
          </div>
          <p class="seat-line">{{ mobSpeech(round, 3) }}</p>
          <div v-if="round" class="seat-foot">
            <span class="act-badge" :class="actionTone(round.seats[3].lastAction)">{{ actionLabel(round.seats[3].lastAction, round.seats[3].lastPaid) }}</span>
            <span>투입 {{ money(round.seats[3].committed) }}</span>
          </div>
          <p v-if="round && seatHandText(round, round.seats[3])" class="hand-badge">{{ seatHandText(round, round.seats[3]) }}</p>
        </article>

        <!-- SOUTH: Seat 0 (Player) -->
        <section
          class="player-seat seat-south"
          :class="{
            active: isPlayerTurn || round?.phase === 'SELECT_PAIR',
            folded: playerSeat?.folded,
            winner: round?.phase === 'SETTLED' && round.settlement?.winners.includes(0),
          }"
          aria-label="내 좌석"
        >
          <div class="player-avatar">
            <MobReaction :cue="reactions[0]" :reduced="reduced" :running="running">
              <MobAvatar :outfit="playerMobOutfit" :pose="playerMobPose(round)" :label="playerMobName" variant="player" />
            </MobReaction>
            <FrameScene v-if="sleeveSceneRound" :key="sleeveSceneRound"
              class="sleeve-scene" scene="MOB_COMEBACK" label="빈 소매 모브가 카드를 두 장 드는 장면"
              :reduced="reduced" :running="running" @done="sleeveSceneRound = null" />
          </div>
          <div class="player-info">
            <div class="seat-head">
              <span class="seat-name">
                {{ playerMobName }} (내 패)
                <em v-if="(round ? round.leadSeat : game.seotda.nextLeadSeat) === 0" class="lead-badge">선</em>
              </span>
              <span v-if="round && playerSeat" class="status-pill">{{ seatStatusLabel(round, playerSeat) }}</span>
            </div>
            <p v-if="round && playerSeat && seatHandText(round, playerSeat)" class="player-hand-name">
              {{ seatHandText(round, playerSeat) }}
            </p>
            <p v-else class="player-sub">2장 또는 3장 섯다 모드와 판돈을 선택하세요.</p>
            <div v-if="round && playerSeat" class="player-meta">
              <span>투입 {{ money(playerSeat.committed) }}칩</span>
              <span>예약 잔액 {{ money(playerSeat.budgetRemaining) }}칩</span>
              <span class="act-badge" :class="actionTone(playerSeat.lastAction)">{{ actionLabel(playerSeat.lastAction, playerSeat.lastPaid) }}</span>
            </div>
          </div>

          <div class="player-cards">
            <template v-if="round && playerSeat">
              <div
                v-for="(c, idx) in playerSeat.cards"
                :key="idx"
                class="player-card-slot"
                :class="{
                  selectable: round.phase === 'SELECT_PAIR',
                  picked: isCardPicked(idx),
                }"
                @click="togglePickedCard(idx)"
              >
                <HwatuCard :card="c" size="md" />
              </div>
            </template>
            <template v-else>
              <div class="card-slot md" aria-hidden="true" />
              <div class="card-slot md" aria-hidden="true" />
              <div v-if="selectedMode === '3card'" class="card-slot md" aria-hidden="true" />
            </template>
          </div>
        </section>
      </div>
    </div>

    <!-- Controls -->
    <div class="controls">
      <div v-if="!round && otherGameActive" class="bet-section lock-banner" role="status">
        <div class="bet-copy">
          <strong>{{ otherGameLabel }} 판이 진행 중입니다.</strong>
          <small>공용 칩 보호를 위해 진행 중인 판을 마친 뒤 섯다를 시작할 수 있습니다.</small>
        </div>
        <button type="button" class="primary" @click="emit('jump', activeGame!)">{{ otherGameLabel }} 이어하기</button>
      </div>

      <div v-else-if="!round" class="bet-section">
        <div class="bet-copy">
          <div class="mode-row">
            <button type="button" class="mode-btn" :aria-pressed="selectedMode === '2card'" :disabled="locked" @click="selectedMode = '2card'">2장 섯다</button>
            <button type="button" class="mode-btn" :aria-pressed="selectedMode === '3card'" :disabled="locked" @click="selectedMode = '3card'">3장 섯다</button>
            <strong>앤티 <b>{{ money(selectedAnte) }}칩</b> · 최대 예약 <b>{{ money(seotdaMaxContribution(selectedAnte)) }}칩</b></strong>
          </div>
          <small>이번 판 최대 투입액 상한 {{ money(betCap) }}칩 · {{ tierName }} (총재산 {{ money(totalWealth) }}칩)</small>
        </div>
        <div class="actions">
          <button
            v-for="ante in visibleAnteOptions"
            :key="ante"
            type="button"
            class="chip"
            :aria-pressed="selectedAnte === ante"
            :disabled="locked || !validSeotdaAnte(ante, game.wallet, betCap)"
            @click="selectedAnte = ante"
          >
            {{ money(ante) }}칩 판 <small>예약 {{ money(seotdaMaxContribution(ante)) }}</small>
          </button>
          <button
            type="button"
            class="primary"
            :disabled="locked || !validSeotdaAnte(selectedAnte, game.wallet, betCap)"
            @click="emit('move', { type: 'START_SEOTDA', ante: selectedAnte, mode: selectedMode })"
          >
            게임 시작
          </button>
        </div>
      </div>

      <!-- 3-Card Pair Selection -->
      <div v-else-if="round.phase === 'SELECT_PAIR' && threeCardOptions" class="bet-section select-box" role="status">
        <div class="bet-copy">
          <strong>3장 중 승부에 낼 2장 조합을 선택하세요</strong>
          <small>특수패(땡잡이·암행어사·구사) 조합도 직접 골라 역전을 노릴 수 있습니다.</small>
        </div>
        <div class="actions">
          <button
            v-for="opt in threeCardOptions"
            :key="opt.pair.join('-')"
            type="button"
            class="pair-btn"
            :aria-pressed="pickedPair[0] === opt.pair[0] && pickedPair[1] === opt.pair[1]"
            :disabled="locked"
            @click="pickedPair = [...opt.pair] as [number, number]"
          >
            {{ opt.cards[0].month }}·{{ opt.cards[1].month }} ({{ opt.eval.name }})
          </button>
          <button
            type="button"
            class="primary"
            :disabled="locked"
            @click="emit('move', { type: 'SELECT_SEOTDA_PAIR', pair: pickedPair })"
          >
            이 조합으로 공개
          </button>
        </div>
      </div>

      <!-- Player Korean Betting Turn -->
      <div v-else-if="isPlayerTurn" class="bet-section">
        <div class="bet-copy">
          <strong>내 차례 · {{ round.phase === 'BETTING_1' ? '1구 베팅' : '본 베팅' }}</strong>
          <small>예약 잔액 {{ money(round.seats[0].budgetRemaining) }}칩 · 현재 목표 {{ money(round.currentTarget) }}칩</small>
        </div>
        <div class="actions">
          <button
            v-if="playerAllowed.includes('CHECK')"
            type="button"
            class="primary"
            :disabled="locked"
            @click="emit('move', { type: 'SEOTDA_ACTION', action: 'CHECK' })"
          >
            체크 <small>0칩</small>
          </button>
          <button
            v-if="playerAllowed.includes('CALL')"
            type="button"
            class="primary"
            :disabled="locked"
            @click="emit('move', { type: 'SEOTDA_ACTION', action: 'CALL' })"
          >
            콜 {{ money(btnCost('CALL')) }} <small>맞추기</small>
          </button>
          <button
            v-if="playerAllowed.includes('PPING')"
            type="button"
            class="btn-warm"
            :disabled="locked"
            @click="emit('move', { type: 'SEOTDA_ACTION', action: 'PPING' })"
          >
            삥 {{ money(btnCost('PPING')) }} <small>기본</small>
          </button>
          <button
            v-if="playerAllowed.includes('QUARTER')"
            type="button"
            class="btn-warm"
            :disabled="locked"
            @click="emit('move', { type: 'SEOTDA_ACTION', action: 'QUARTER' })"
          >
            쿼터 {{ money(btnCost('QUARTER')) }} <small>팟 25%</small>
          </button>
          <button
            v-if="playerAllowed.includes('HALF')"
            type="button"
            class="btn-hot"
            :disabled="locked"
            @click="emit('move', { type: 'SEOTDA_ACTION', action: 'HALF' })"
          >
            하프 {{ money(btnCost('HALF')) }} <small>팟 50%</small>
          </button>
          <button
            v-if="playerAllowed.includes('DDADANG')"
            type="button"
            class="btn-ddadang"
            :disabled="locked"
            @click="emit('move', { type: 'SEOTDA_ACTION', action: 'DDADANG' })"
          >
            따당 {{ money(btnCost('DDADANG')) }} <small>2배 압박</small>
          </button>
          <button
            v-if="playerAllowed.includes('FOLD')"
            type="button"
            :disabled="locked"
            @click="emit('move', { type: 'SEOTDA_ACTION', action: 'FOLD' })"
          >
            다이 <small>포기</small>
          </button>
        </div>
      </div>

      <!-- Rematch Notice -->
      <div v-else-if="round.phase === 'REMATCH_READY' && round.rematchNotice" class="bet-section rematch-box" role="status">
        <div class="bet-copy">
          <strong>재경기 안내 · {{ rematchDescription }}</strong>
          <small>기존 팟 {{ money(round.pot) }}칩과 생존자({{ round.rematchNotice.survivors.map(seatName).join(', ') }}) 그대로 새 패를 받습니다.</small>
        </div>
        <div class="actions">
          <button type="button" class="primary" :disabled="locked" @click="emit('move', { type: 'CONFIRM_SEOTDA_REMATCH' })">
            재경기 패 받기 ({{ round.rematchCount + 1 }}/{{ SEOTDA_CONFIG.maxRematches }})
          </button>
          <button v-if="canFastForward" type="button" :disabled="locked" @click="emit('move', { type: 'FAST_FORWARD_SEOTDA' })">
            결과 바로 보기
          </button>
        </div>
      </div>

      <!-- NPC Turn / Fold Spectate -->
      <div v-else-if="isNpcTurn" class="bet-section" role="status">
        <div class="bet-copy">
          <strong>{{ seatName(round.turnSeat!) }} 차례 진행 중…</strong>
          <small v-if="canFastForward">다이 상태입니다. 남은 좌석 대결을 보거나 결과를 바로 확인할 수 있습니다.</small>
          <small v-else>현재 팟 {{ money(round.pot) }}칩</small>
        </div>
        <div class="actions">
          <button v-if="canFastForward" type="button" class="primary" :disabled="locked" @click="emit('move', { type: 'FAST_FORWARD_SEOTDA' })">
            결과 바로 보기
          </button>
        </div>
      </div>

      <!-- Settled -->
      <div v-else-if="round.phase === 'SETTLED' && round.settlement" class="bet-section settled">
        <div class="bet-copy" role="status">
          <strong>{{ settlementHeadline }}</strong>
          <small>
            순손익 {{ profit(round.settlement.playerNet) }}칩 · 팟 획득 {{ money(round.settlement.playerPayout) }}칩 · 미사용 예약 반환 {{ money(round.settlement.playerRefund) }}칩
          </small>
        </div>
        <button type="button" class="primary" :disabled="locked" @click="emit('move', { type: 'CLEAR_SEOTDA_ROUND' })">
          다음 판
        </button>
      </div>

      <details :open="game.seotda.stats.played === 0 && !round ? true : undefined">
        <summary>섯다 규칙 &amp; AI 학습 ({{ SEOTDA_CONFIG.rulesVersion }})</summary>
        <p><strong>2장 섯다</strong>는 1구(1장) 베팅 후 2구(2장) 본 베팅을 진행합니다. <strong>3장 섯다</strong>는 2장 1구 베팅 → 3장째 배분 후 본 베팅 → 생존 시 3장 중 원하는 2장을 골라 승부합니다.</p>
        <p>한국식 베팅(<strong>체크 · 콜 · 삥 · 쿼터 · 하프 · 따당 · 다이</strong>)을 지원하며, 판당 좌석 최대 투입액은 8A로 통일해 예약 후 정산 시 미사용분과 획득 팟을 정확히 반환합니다.</p>
        <p>아노코와 두 모브는 상대 숨은 패를 보지 않고 공개된 베팅 행동과 누적 판 기록을 학습해 레인지와 블러프 대응을 조정합니다.</p>
      </details>
    </div>
  </div>
</template>

<style scoped>
.seotda-wrap { display: grid; gap: 10px; }
.felt {
  isolation: isolate;
  position: relative;
  padding: 10px;
  background: #0c2e28;
  border: 1px solid #a58c54;
  border-radius: 14px;
  overflow: hidden;
}
.texture { position: absolute; inset: 0; z-index: -1; background-size: cover; background-position: 50% 55%; }
.texture::after { content: ''; position: absolute; inset: 0; background: radial-gradient(ellipse at center, #0e382fa0 0%, #071916e6 100%); }
.felt[data-felt="felt_wine"] .texture { filter: hue-rotate(219deg) saturate(0.8); }
.felt[data-felt="felt_midnight"] .texture { filter: hue-rotate(95deg) saturate(0.62); }

.arena-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(175px, 0.88fr) minmax(0, 1fr);
  grid-template-areas:
    "north north north"
    "west center east"
    "south south south";
  gap: 8px;
  align-items: center;
}
.seat-west { grid-area: west; }
.seat-east { grid-area: east; }
.pot-center { grid-area: center; }
.seat-south { grid-area: south; }

.seat-card {
  display: grid;
  gap: 5px;
  padding: 7px 10px;
  border-radius: 10px;
  background: #0f231fe0;
  border: 1px solid #ffffff24;
  min-width: 0;
}
.seat-card.seat-north {
  grid-area: north;
  justify-self: center;
  width: min(100%, 440px);
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 12px;
}
.seat-portrait-col { display: grid; justify-items: center; gap: 3px; flex: none; }
.seat-main { display: grid; gap: 4px; flex: 1; min-width: 0; }
.side-body { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.anoko-box {
  width: clamp(72px, 10vw, 100px);
  height: clamp(72px, 10vw, 100px);
  flex: none;
}

.seat-card.active, .player-seat.active {
  border-color: #f2cc76;
  box-shadow: 0 0 0 1.5px #f2cc7678;
}
.seat-card.winner, .player-seat.winner {
  border-color: #7ee0a2;
  background: #133627eb;
}
.seat-card.folded, .player-seat.folded {
  opacity: 0.62;
}
.seat-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 5px;
  font-size: 0.82rem;
}
.seat-name {
  font-weight: 800;
  color: #f5f1dc;
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.lead-badge {
  font-style: normal;
  font-size: 0.68rem;
  font-weight: 800;
  padding: 1px 5px;
  border-radius: 8px;
  background: #f2cc76;
  color: #1f241c;
}
.status-pill {
  font-size: 0.7rem;
  padding: 1px 6px;
  border-radius: 8px;
  background: #1d3530;
  color: #d6e4da;
  white-space: nowrap;
}
.chip-stack-pill {
  font-size: 0.69rem;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 8px;
  background: #162624;
  border: 1px solid #c29c5a55;
  color: #f3d794;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.chip-stack-pill.busted {
  background: #612026;
  border-color: #f28d8d99;
  color: #ffe2e2;
}
.seat-cards, .player-cards {
  display: flex;
  gap: 5px;
  align-items: flex-start;
  flex-wrap: wrap;
}
.card-slot {
  width: clamp(42px, 6vw, 56px);
  aspect-ratio: 2 / 3;
  border-radius: 5px;
  border: 1px dashed #d9d8b860;
  background: #0c252155;
}
.card-slot.md {
  width: clamp(82px, 13vw, 114px);
  border-radius: 7px;
}
.seat-line {
  margin: 0;
  font-size: 0.76rem;
  color: #ffe9b3;
  background: #162e29d4;
  border-radius: 7px;
  padding: 2px 7px;
  width: fit-content;
  max-width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.seat-foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
  font-size: 0.75rem;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
.act-badge {
  padding: 1px 7px;
  border-radius: 7px;
  font-weight: 800;
  font-size: 0.73rem;
}
.tone-calm { background: #1e3732; color: #dbe9df; }
.tone-warm { background: #5a4319; color: #ffe39b; }
.tone-hot { background: #7b2226; color: #ffd9d2; border: 1px solid #f29a8570; }
.tone-fold { background: #262e2d; color: #96a49d; }
.hand-badge {
  margin: 0;
  font-size: 0.8rem;
  font-weight: 800;
  color: var(--gold);
}

/* Center Oval Pot */
.pot-center {
  display: grid;
  justify-items: center;
  gap: 5px;
  padding: 12px 10px;
  border-radius: 26px;
  background: radial-gradient(circle at 50% 45%, #163d34e8, #0c231fe8);
  border: 2px solid #c29c5a88;
  box-shadow: inset 0 0 18px #0006, 0 4px 12px #0006;
  text-align: center;
}
.stage-pill {
  font-size: 0.74rem;
  font-weight: 800;
  padding: 2px 9px;
  border-radius: 10px;
  background: #112622;
  color: #cfe4d8;
  border: 1px solid #ffffff22;
}
.pot-value { display: grid; gap: 1px; }
.pot-value small { font-size: 0.72rem; color: var(--muted); }
.pot-value strong { font-size: clamp(1.1rem, 2.3vw, 1.45rem); color: var(--gold); font-variant-numeric: tabular-nums; }
.pot-meta {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 4px 8px;
  font-size: 0.72rem;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
.rematch-tag { padding: 1px 6px; border-radius: 7px; background: #5b3b1e; color: #ffe2a1; font-weight: 700; }
.callout-banner {
  margin: 0;
  padding: 3px 9px;
  border-radius: 9px;
  font-size: 0.78rem;
  font-weight: 800;
}
.ai-read-chip {
  margin: 0;
  font-size: 0.69rem;
  color: #b7d2c4;
  opacity: 0.88;
}

/* Player Bottom Seat */
.player-seat {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  border-radius: 11px;
  background: #102521eb;
  border: 1px solid #ffffff2e;
}
.player-avatar { position:relative; flex:none; }
.sleeve-scene {
  position:absolute; left:0; bottom:calc(100% + 6px); width:clamp(120px, 30vw, 220px);
  z-index:2; pointer-events:none; box-shadow:0 4px 14px #0008; border:1px solid #d2b26e;
}
.player-info { display: grid; gap: 4px; min-width: 0; flex: 1; }
.player-hand-name { margin: 0; font-size: 1.05rem; font-weight: 800; color: var(--gold); }
.player-sub { margin: 0; font-size: 0.82rem; color: var(--muted); }
.player-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  font-size: 0.79rem;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
.player-card-slot.selectable { cursor: pointer; transition: transform 120ms ease; }
.player-card-slot.selectable:hover { transform: translateY(-3px); }
.player-card-slot.picked {
  transform: translateY(-7px);
  filter: drop-shadow(0 0 6px #f2cc76cc);
}

/* Controls */
.controls { display: grid; gap: 8px; }
.bet-section {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px 12px;
  border: 1px solid #ffffff28;
  border-radius: 9px;
  padding: 9px 11px;
  background: #202d2b;
}
.mode-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; }
.mode-btn { padding: 4px 10px !important; min-height: 29px !important; font-size: 0.8rem !important; }
.mode-btn[aria-pressed="true"], .pair-btn[aria-pressed="true"] {
  background: #3d554d !important;
  border-color: var(--gold) !important;
  color: #fff4d1 !important;
}
.select-box { border-color: #f2cc76; background: #263125; }
.rematch-box { border-color: #e4b65c; background: #2d291f; }
.lock-banner { border-color: #c29c5a88; }
.bet-copy { display: grid; gap: 3px; }
.bet-copy b, .settled strong { color: var(--gold); }
.bet-copy small, .actions small, details { color: var(--muted); }
.actions { display: flex; flex-wrap: wrap; gap: 6px; }
.actions small { display: block; font-size: 0.69rem; }
.actions .primary small { color: #25372c; }
.actions .chip { border-style: dashed; }
.actions .chip[aria-pressed="true"] {
  background: #3d554d;
  border-color: var(--gold);
  color: #fff4d1;
}
.btn-warm { background: #3f3822 !important; border-color: #c9a857 !important; color: #ffebc0 !important; }
.btn-hot { background: #5a2722 !important; border-color: #e07b6a !important; color: #ffe0d8 !important; }
.btn-ddadang { background: #732028 !important; border-color: #ff9c82 !important; color: #fff0d8 !important; }
details { font-size: 0.8rem; }
details summary { width: fit-content; cursor: pointer; }
details p { margin: 4px 0 0; }

@media (max-width: 640px) {
  .arena-grid {
    grid-template-columns: 1fr;
    grid-template-areas: "north" "west" "east" "center" "south";
  }
  .seat-north { width: 100%; }
  .player-seat { flex-wrap: wrap; }
}
</style>
