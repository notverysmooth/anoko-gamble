<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { describePlayerRead } from '../ai/adaptiveAi'
import DealerPortrait from '../blackjack/DealerPortrait.vue'
import { spriteStyle, tableArt } from '../blackjack/blackjackArt'
import type { Equipped } from '../blackjack/blackjackCatalog'
import type { Game, GameId, Move } from '../blackjack/blackjackEngine'
import { playingCardUrl } from '../poker/pokerArt'
import MobPortrait from '../seotda/MobPortrait.vue'
import MobAvatar from '../mob/MobAvatar.vue'
import MobReaction from '../mob/MobReaction.vue'
import { mobSpeech, useTableReactions } from '../mob/mobReactions'
import type { MobOutfit, MobPose as AvatarPose } from '../mob/mobWardrobe'
import type { MobPose } from '../seotda/seotdaArt'
import type { HoldemBetAction } from './holdemAi'
import {
  allowedHoldemActions,
  holdemActionCost,
  holdemMaxContribution,
  validHoldemBb,
  type HoldemRound,
  type HoldemSeatState,
} from './holdemEngine'
import {
  evaluateHoldemCards,
  HOLDEM_CONFIG,
  SEOTDA_SEATS,
  type SeatId,
} from './holdemRules'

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

const suitNames = { '♠': '스페이드', '♥': '하트', '♣': '클럽', '♦': '다이아몬드' } as const
const selectedBb = ref<number>(HOLDEM_CONFIG.bbOptions[0] ?? 10)
const round = computed(() => props.game.holdem.round)
const reactions = useTableReactions(round)
const tableStyle = { backgroundImage: `url("${tableArt}")` }
const money = (n: number) => n.toLocaleString('ko-KR')
const profit = (n: number) => (n > 0 ? '+' : '') + money(n)
const aiReadSummary = computed(() => describePlayerRead(props.game.aiMemory))

const otherGameActive = computed(() => props.activeGame !== null && props.activeGame !== 'holdem')
const otherGameLabel = computed(() => {
  if (props.activeGame === 'blackjack') return '블랙잭'
  if (props.activeGame === 'seotda') return '섯다'
  return '5장 포커'
})

const visibleBbOptions = computed(() => {
  const unlocked = HOLDEM_CONFIG.bbOptions.filter(bb => holdemMaxContribution(bb) <= props.betCap)
  const nextLocked = HOLDEM_CONFIG.bbOptions.find(bb => holdemMaxContribution(bb) > props.betCap)
  const list = nextLocked !== undefined ? [...unlocked, nextLocked] : unlocked
  if (list.length <= 6) return list
  return Array.from(new Set([list[0]!, ...list.slice(-5)])).sort((a, b) => a - b)
})

watch(
  () => [props.game.wallet, props.betCap, round.value?.id] as const,
  () => {
    if (round.value) return
    if (!validHoldemBb(selectedBb.value, props.game.wallet, props.betCap)) {
      const firstValid = HOLDEM_CONFIG.bbOptions.find(bb => validHoldemBb(bb, props.game.wallet, props.betCap))
      if (firstValid !== undefined) selectedBb.value = firstValid
    }
  },
  { immediate: true },
)

const playerSeat = computed(() => round.value?.seats[0] ?? null)
const playerEval = computed(() => {
  const r = round.value
  const s = playerSeat.value
  if (!r || !s) return null
  if (r.phase === 'SETTLED' && r.settlement?.evals[0]) return r.settlement.evals[0]!
  return evaluateHoldemCards([...s.hole, ...r.community])
})

const playerAllowed = computed<HoldemBetAction[]>(() => {
  if (!round.value) return []
  return allowedHoldemActions(round.value, 0)
})

const isPlayerTurn = computed(() => !!round.value && round.value.phase !== 'SETTLED' && round.value.turnSeat === 0)
const isNpcTurn = computed(() => !!round.value && round.value.phase !== 'SETTLED' && round.value.turnSeat !== null && round.value.turnSeat !== 0)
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
      : HOLDEM_CONFIG.npcDelayMs.min
        + Math.floor(Math.random() * (HOLDEM_CONFIG.npcDelayMs.max - HOLDEM_CONFIG.npcDelayMs.min + 1))
    npcTimer = window.setTimeout(() => {
      npcTimer = undefined
      if (isNpcTurn.value && !props.locked && !props.readOnly && props.running) {
        emit('move', { type: 'STEP_HOLDEM_NPC' })
      }
    }, delay)
  },
  { immediate: true },
)
onBeforeUnmount(clearNpcTimer)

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

function playerMobPose(r: HoldemRound | null): AvatarPose {
  if (!r) return 'idle'
  if (r.seats[0].folded) return 'fold'
  if (r.phase === 'SETTLED') {
    if (r.settlement?.winners.includes(0)) return 'win'
    return 'bust'
  }
  if (r.turnSeat === 0) return 'thinking'
  const act = r.seats[0].lastAction
  if (act === 'BET_SMALL' || act === 'BET_HALF' || act === 'BET_POT') return 'raise'
  return 'idle'
}

function seatName(id: SeatId): string {
  if (id === 0) return playerMobName.value
  if (id === 1) return SEOTDA_SEATS[1].name
  return npcSnap(id).name
}

function isSeatRevealed(r: HoldemRound, seat: HoldemSeatState): boolean {
  if (seat.id === 0) return true
  return r.phase === 'SETTLED' && !!r.settlement?.revealed && !seat.folded
}

function seatRoleBadge(r: HoldemRound | null, id: SeatId): string {
  if (!r) return id === props.game.holdem.nextDealerSeat ? 'D' : ''
  if (r.dealerSeat === id) return 'D'
  if (r.sbSeat === id) return 'SB'
  if (r.bbSeat === id) return 'BB'
  return ''
}

function seatStatusLabel(r: HoldemRound, seat: HoldemSeatState): string {
  if (r.phase === 'SETTLED' && r.settlement?.winners.includes(seat.id)) return '승리'
  if (seat.folded) return '다이'
  if (r.phase !== 'SETTLED' && r.turnSeat === seat.id) return '차례'
  return '대기'
}

function actionLabel(act: HoldemBetAction | null, paid: number): string {
  if (!act) return paid > 0 ? `블라인드 ${money(paid)}` : '대기'
  switch (act) {
    case 'CHECK': return '체크'
    case 'CALL': return `콜 ${money(paid)}`
    case 'BET_SMALL': return `베팅 ${money(paid)}`
    case 'BET_HALF': return `하프 팟 ${money(paid)}`
    case 'BET_POT': return `팟 베팅 ${money(paid)}`
    case 'FOLD': return '다이'
  }
}

function actionTone(act: HoldemBetAction | null): string {
  if (act === 'BET_POT' || act === 'BET_HALF') return 'tone-hot'
  if (act === 'BET_SMALL') return 'tone-warm'
  if (act === 'FOLD') return 'tone-fold'
  return 'tone-calm'
}

const streetLabel = computed(() => {
  const r = round.value
  if (!r) return '4인 텍사스 홀덤 · 대기'
  switch (r.phase) {
    case 'PREFLOP': return '프리플랍 (1/4)'
    case 'FLOP': return '플랍 (2/4)'
    case 'TURN': return '턴 (3/4)'
    case 'RIVER': return '리버 (4/4)'
    default: return '쇼다운 · 정산 완료'
  }
})

const lastCallout = computed(() => {
  const entry = round.value?.log.at(-1)
  if (!entry) return null
  return {
    seatName: seatName(entry.seat),
    text: actionLabel(entry.action, entry.paid),
    tone: actionTone(entry.action),
  }
})

const settlementHeadline = computed(() => {
  const s = round.value?.settlement
  if (!s) return ''
  const winners = s.winners.map(seatName).join(', ')
  if (s.reason === 'fold_win') return `${winners} 단독 생존 승리 (패 비공개)`
  const detail = s.winners[0] !== undefined ? s.evals[s.winners[0]!]?.detail : ''
  return s.reason === 'split'
    ? `${winners} 공동 승리 (${detail})`
    : `${winners} 승리 · ${detail}`
})

function anokoPose(r: HoldemRound | null): string {
  if (!r) return 'dealer_ready'
  const seat = r.seats[1]
  if (r.phase === 'SETTLED') {
    if (r.settlement?.winners.includes(1)) return 'player_blackjack'
    if (seat.folded) return 'player_bust'
    return 'dealer_ready'
  }
  if (seat.folded) return 'player_bust'
  if (r.turnSeat === 1) return 'thinking_peek'
  if (seat.lastAction === 'BET_POT' || seat.lastAction === 'BET_HALF') return 'serious_tie'
  return 'dealer_ready'
}

function anokoSpeech(r: HoldemRound | null): string {
  if (!r) return '파파!'
  const seat = r.seats[1]
  if (r.phase === 'SETTLED') {
    if (r.settlement?.winners.includes(1)) return '파야이야!'
    if (seat.folded) return '파파…'
    return '치리…'
  }
  if (seat.folded) return '파…'
  if (r.turnSeat === 1) return '파… 파파.'
  if (seat.lastAction === 'BET_POT' || seat.lastAction === 'BET_HALF') return '파야이야!'
  if (seat.lastAction === 'BET_SMALL') return '파야!'
  return '파파.'
}

function mobPose(r: HoldemRound | null, seatId: 2 | 3): MobPose {
  if (!r) return 'idle'
  const seat = r.seats[seatId]
  if (r.phase === 'SETTLED') {
    if (r.settlement?.winners.includes(seatId)) return 'win'
    if (seat.folded) return 'fold'
    return 'idle'
  }
  if (seat.folded) return 'fold'
  if (r.turnSeat === seatId) return 'thinking'
  if (seat.lastAction === 'BET_POT' || seat.lastAction === 'BET_HALF' || seat.lastAction === 'BET_SMALL') return 'raise'
  return 'idle'
}

function btnCost(act: HoldemBetAction): number {
  return round.value ? holdemActionCost(round.value, 0, act) : 0
}
</script>

<template>
  <div class="holdem-wrap">
    <div class="felt" :data-felt="equipped.table" :class="{ reduced }">
      <div class="texture" :style="tableStyle" aria-hidden="true" />

      <div class="arena-grid">
        <!-- NORTH: Timid Mob (Seat 2) -->
        <article
          class="seat-card seat-north"
          :class="{
            active: round && round.phase !== 'SETTLED' && round.turnSeat === 2,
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
              <span class="seat-name">{{ npcSnap(2).name }}<em v-if="seatRoleBadge(round, 2)" class="role-badge">{{ seatRoleBadge(round, 2) }}</em></span>
              <span class="chip-stack-pill" :class="{ busted: round?.phase === 'SETTLED' && npcSnap(2).busted }">{{ npcChipsText(2) }}</span>
              <span v-if="round" class="status-pill">{{ seatStatusLabel(round, round.seats[2]) }}</span>
            </div>
            <div class="hole-cards">
              <template v-if="round">
                <div v-for="(c, idx) in round.seats[2].hole" :key="idx" class="mini-unit">
                  <template v-if="isSeatRevealed(round, round.seats[2])">
                    <div class="pcard sm face" role="img" :aria-label="suitNames[c.suit] + ' ' + c.rank">
                      <img class="card-img" :src="playingCardUrl(c.suit, c.rank)" alt="" draggable="false" />
                    </div>
                    <span class="cap sm" :class="{ red: c.suit === '♥' || c.suit === '♦' }" aria-hidden="true">{{ c.rank }}{{ c.suit }}</span>
                  </template>
                  <div v-else class="pcard sm back" role="img" aria-label="비공개 카드" :style="spriteStyle(equipped.cardBack ?? 'back_navy')" />
                </div>
              </template>
              <template v-else>
                <div class="pcard sm empty" aria-hidden="true" />
                <div class="pcard sm empty" aria-hidden="true" />
              </template>
            </div>
            <div v-if="round" class="seat-foot">
              <span class="act-badge" :class="actionTone(round.seats[2].lastAction)">{{ actionLabel(round.seats[2].lastAction, round.seats[2].lastPaid) }}</span>
              <span>투입 {{ money(round.seats[2].committed) }}</span>
            </div>
            <p v-if="round?.phase === 'SETTLED' && round.settlement?.evals[2]" class="hand-badge">{{ round.settlement.evals[2]!.detail }}</p>
          </div>
        </article>

        <!-- WEST: Anoko (Seat 1) -->
        <article
          class="seat-card seat-west"
          :class="{
            active: round && round.phase !== 'SETTLED' && round.turnSeat === 1,
            folded: round?.seats[1].folded,
            winner: round?.phase === 'SETTLED' && round.settlement?.winners.includes(1),
          }"
          aria-label="아노코 좌석"
        >
          <div class="seat-head">
            <span class="seat-name">아노코<em v-if="seatRoleBadge(round, 1)" class="role-badge">{{ seatRoleBadge(round, 1) }}</em></span>
            <span v-if="round" class="status-pill">{{ seatStatusLabel(round, round.seats[1]) }}</span>
          </div>
          <div class="side-body">
            <div class="anoko-box">
              <DealerPortrait :pose="anokoPose(round)" :reduced="reduced" :running="running" :equipped="equipped" />
            </div>
            <div class="hole-cards">
              <template v-if="round">
                <div v-for="(c, idx) in round.seats[1].hole" :key="idx" class="mini-unit">
                  <template v-if="isSeatRevealed(round, round.seats[1])">
                    <div class="pcard sm face" role="img" :aria-label="suitNames[c.suit] + ' ' + c.rank">
                      <img class="card-img" :src="playingCardUrl(c.suit, c.rank)" alt="" draggable="false" />
                    </div>
                    <span class="cap sm" :class="{ red: c.suit === '♥' || c.suit === '♦' }" aria-hidden="true">{{ c.rank }}{{ c.suit }}</span>
                  </template>
                  <div v-else class="pcard sm back" role="img" aria-label="비공개 카드" :style="spriteStyle(equipped.cardBack ?? 'back_navy')" />
                </div>
              </template>
              <template v-else>
                <div class="pcard sm empty" aria-hidden="true" />
                <div class="pcard sm empty" aria-hidden="true" />
              </template>
            </div>
          </div>
          <p class="seat-line">{{ anokoSpeech(round) }}</p>
          <div v-if="round" class="seat-foot">
            <span class="act-badge" :class="actionTone(round.seats[1].lastAction)">{{ actionLabel(round.seats[1].lastAction, round.seats[1].lastPaid) }}</span>
            <span>투입 {{ money(round.seats[1].committed) }}</span>
          </div>
          <p v-if="round?.phase === 'SETTLED' && round.settlement?.evals[1]" class="hand-badge">{{ round.settlement.evals[1]!.detail }}</p>
        </article>

        <!-- CENTER: Community Board & Pot -->
        <div class="board-center">
          <div class="board-top">
            <span class="stage-pill">{{ streetLabel }}</span>
            <strong v-if="round" class="pot-pill">팟 {{ money(round.pot) }}칩</strong>
          </div>
          <div class="community-row" aria-label="공용 커뮤니티 카드">
            <div v-for="i in 5" :key="i" class="comm-unit">
              <template v-if="round && round.community[i - 1]">
                <div class="pcard board face" role="img" :aria-label="suitNames[round.community[i - 1]!.suit] + ' ' + round.community[i - 1]!.rank">
                  <img class="card-img" :src="playingCardUrl(round.community[i - 1]!.suit, round.community[i - 1]!.rank)" alt="" draggable="false" />
                </div>
                <span class="cap" :class="{ red: round.community[i - 1]!.suit === '♥' || round.community[i - 1]!.suit === '♦' }" aria-hidden="true">
                  {{ round.community[i - 1]!.rank }}{{ round.community[i - 1]!.suit }}
                </span>
              </template>
              <div v-else class="pcard board empty" aria-hidden="true" />
            </div>
          </div>
          <p v-if="lastCallout" class="callout-banner" :class="lastCallout.tone">{{ lastCallout.seatName }} · {{ lastCallout.text }}</p>
          <p class="ai-read-chip">{{ aiReadSummary }}</p>
        </div>

        <!-- EAST: Bluff Mob (Seat 3) -->
        <article
          class="seat-card seat-east"
          :class="{
            active: round && round.phase !== 'SETTLED' && round.turnSeat === 3,
            folded: round?.seats[3].folded || (round?.phase === 'SETTLED' && npcSnap(3).busted),
            winner: round?.phase === 'SETTLED' && round.settlement?.winners.includes(3),
          }"
          :aria-label="npcSnap(3).name + ' 좌석'"
        >
          <div class="seat-head">
            <span class="seat-name">{{ npcSnap(3).name }}<em v-if="seatRoleBadge(round, 3)" class="role-badge">{{ seatRoleBadge(round, 3) }}</em></span>
            <span class="chip-stack-pill" :class="{ busted: round?.phase === 'SETTLED' && npcSnap(3).busted }">{{ npcChipsText(3) }}</span>
            <span v-if="round" class="status-pill">{{ seatStatusLabel(round, round.seats[3]) }}</span>
          </div>
          <div class="side-body">
            <MobReaction :cue="reactions[3]" :reduced="reduced" :running="running">
              <MobPortrait persona="bluff" :pose="mobPose(round, 3)" :label="npcSnap(3).name" :outfit="npcSnap(3).outfit" />
            </MobReaction>
            <div class="hole-cards">
              <template v-if="round">
                <div v-for="(c, idx) in round.seats[3].hole" :key="idx" class="mini-unit">
                  <template v-if="isSeatRevealed(round, round.seats[3])">
                    <div class="pcard sm face" role="img" :aria-label="suitNames[c.suit] + ' ' + c.rank">
                      <img class="card-img" :src="playingCardUrl(c.suit, c.rank)" alt="" draggable="false" />
                    </div>
                    <span class="cap sm" :class="{ red: c.suit === '♥' || c.suit === '♦' }" aria-hidden="true">{{ c.rank }}{{ c.suit }}</span>
                  </template>
                  <div v-else class="pcard sm back" role="img" aria-label="비공개 카드" :style="spriteStyle(equipped.cardBack ?? 'back_navy')" />
                </div>
              </template>
              <template v-else>
                <div class="pcard sm empty" aria-hidden="true" />
                <div class="pcard sm empty" aria-hidden="true" />
              </template>
            </div>
          </div>
          <p class="seat-line">{{ mobSpeech(round, 3) }}</p>
          <div v-if="round" class="seat-foot">
            <span class="act-badge" :class="actionTone(round.seats[3].lastAction)">{{ actionLabel(round.seats[3].lastAction, round.seats[3].lastPaid) }}</span>
            <span>투입 {{ money(round.seats[3].committed) }}</span>
          </div>
          <p v-if="round?.phase === 'SETTLED' && round.settlement?.evals[3]" class="hand-badge">{{ round.settlement.evals[3]!.detail }}</p>
        </article>

        <!-- SOUTH: Player (Seat 0) -->
        <section
          class="player-seat seat-south"
          :class="{
            active: isPlayerTurn,
            folded: playerSeat?.folded,
            winner: round?.phase === 'SETTLED' && round.settlement?.winners.includes(0),
          }"
          aria-label="내 좌석"
        >
          <MobReaction :cue="reactions[0]" :reduced="reduced" :running="running">
            <MobAvatar :outfit="playerMobOutfit" :pose="playerMobPose(round)" :label="playerMobName" variant="player" />
          </MobReaction>
          <div class="player-info">
            <div class="seat-head">
              <span class="seat-name">{{ playerMobName }} (내 홀카드)<em v-if="seatRoleBadge(round, 0)" class="role-badge">{{ seatRoleBadge(round, 0) }}</em></span>
              <span v-if="round && playerSeat" class="status-pill">{{ seatStatusLabel(round, playerSeat) }}</span>
            </div>
            <p v-if="playerEval" class="player-hand-name">{{ playerEval.detail }}</p>
            <p v-else class="player-sub">빅 블라인드(BB)를 선택하고 4인 홀덤을 시작하세요.</p>
            <div v-if="round && playerSeat" class="player-meta">
              <span>총 투입 {{ money(playerSeat.committed) }}칩</span>
              <span>예약 잔액 {{ money(playerSeat.budgetRemaining) }}칩</span>
              <span class="act-badge" :class="actionTone(playerSeat.lastAction)">{{ actionLabel(playerSeat.lastAction, playerSeat.lastPaid) }}</span>
            </div>
          </div>
          <div class="player-cards">
            <template v-if="round && playerSeat">
              <div v-for="(c, idx) in playerSeat.hole" :key="idx" class="mini-unit">
                <div class="pcard md face" role="img" :aria-label="suitNames[c.suit] + ' ' + c.rank">
                  <img class="card-img" :src="playingCardUrl(c.suit, c.rank)" alt="" draggable="false" />
                </div>
                <span class="cap md" :class="{ red: c.suit === '♥' || c.suit === '♦' }" aria-hidden="true">{{ c.rank }}{{ c.suit }}</span>
              </div>
            </template>
            <template v-else>
              <div class="pcard md empty" aria-hidden="true" />
              <div class="pcard md empty" aria-hidden="true" />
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
          <small>공용 칩 보호를 위해 진행 중인 판을 마친 뒤 홀덤을 시작할 수 있습니다.</small>
        </div>
        <button type="button" class="primary" @click="emit('jump', activeGame!)">{{ otherGameLabel }} 이어하기</button>
      </div>

      <div v-else-if="!round" class="bet-section">
        <div class="bet-copy">
          <strong>블라인드 <b>{{ money(selectedBb / 2) }} / {{ money(selectedBb) }}칩</b> · 최대 예약 <b>{{ money(holdemMaxContribution(selectedBb)) }}칩</b></strong>
          <small>한 판 최대 투입액 상한 {{ money(betCap) }}칩 · {{ tierName }} (총재산 {{ money(totalWealth) }}칩)</small>
        </div>
        <div class="actions">
          <button
            v-for="bb in visibleBbOptions"
            :key="bb"
            type="button"
            class="chip"
            :aria-pressed="selectedBb === bb"
            :disabled="locked || !validHoldemBb(bb, game.wallet, betCap)"
            @click="selectedBb = bb"
          >
            BB {{ money(bb) }} <small>예약 {{ money(holdemMaxContribution(bb)) }}</small>
          </button>
          <button
            type="button"
            class="primary"
            :disabled="locked || !validHoldemBb(selectedBb, game.wallet, betCap)"
            @click="emit('move', { type: 'START_HOLDEM', bb: selectedBb })"
          >
            게임 시작
          </button>
        </div>
      </div>

      <div v-else-if="isPlayerTurn" class="bet-section">
        <div class="bet-copy">
          <strong>내 차례 · {{ streetLabel }}</strong>
          <small>예약 잔액 {{ money(round.seats[0].budgetRemaining) }}칩 · 현재 스트리트 목표 {{ money(round.streetTarget) }}칩</small>
        </div>
        <div class="actions">
          <button v-if="playerAllowed.includes('CHECK')" type="button" class="primary" :disabled="locked" @click="emit('move', { type: 'HOLDEM_ACTION', action: 'CHECK' })">
            체크 <small>0칩</small>
          </button>
          <button v-if="playerAllowed.includes('CALL')" type="button" class="primary" :disabled="locked" @click="emit('move', { type: 'HOLDEM_ACTION', action: 'CALL' })">
            콜 {{ money(btnCost('CALL')) }} <small>맞추기</small>
          </button>
          <button v-if="playerAllowed.includes('BET_SMALL')" type="button" class="btn-warm" :disabled="locked" @click="emit('move', { type: 'HOLDEM_ACTION', action: 'BET_SMALL' })">
            {{ round.streetTarget === 0 ? '베팅' : '레이즈' }} {{ money(btnCost('BET_SMALL')) }} <small>+1 BB</small>
          </button>
          <button v-if="playerAllowed.includes('BET_HALF')" type="button" class="btn-hot" :disabled="locked" @click="emit('move', { type: 'HOLDEM_ACTION', action: 'BET_HALF' })">
            하프 팟 {{ money(btnCost('BET_HALF')) }} <small>팟 50%</small>
          </button>
          <button v-if="playerAllowed.includes('BET_POT')" type="button" class="btn-pot" :disabled="locked" @click="emit('move', { type: 'HOLDEM_ACTION', action: 'BET_POT' })">
            팟 베팅 {{ money(btnCost('BET_POT')) }} <small>강압박</small>
          </button>
          <button v-if="playerAllowed.includes('FOLD')" type="button" :disabled="locked" @click="emit('move', { type: 'HOLDEM_ACTION', action: 'FOLD' })">
            다이 <small>포기</small>
          </button>
        </div>
      </div>

      <div v-else-if="isNpcTurn" class="bet-section" role="status">
        <div class="bet-copy">
          <strong>{{ seatName(round.turnSeat!) }} 차례 진행 중…</strong>
          <small v-if="canFastForward">다이 상태입니다. 관전하거나 결과를 바로 볼 수 있습니다.</small>
          <small v-else>현재 팟 {{ money(round.pot) }}칩</small>
        </div>
        <div class="actions">
          <button v-if="canFastForward" type="button" class="primary" :disabled="locked" @click="emit('move', { type: 'FAST_FORWARD_HOLDEM' })">
            결과 바로 보기
          </button>
        </div>
      </div>

      <div v-else-if="round.phase === 'SETTLED' && round.settlement" class="bet-section settled">
        <div class="bet-copy" role="status">
          <strong>{{ settlementHeadline }}</strong>
          <small>
            순손익 {{ profit(round.settlement.playerNet) }}칩 · 팟 획득 {{ money(round.settlement.playerPayout) }}칩 · 미사용 예약 반환 {{ money(round.settlement.playerRefund) }}칩
          </small>
        </div>
        <button type="button" class="primary" :disabled="locked" @click="emit('move', { type: 'CLEAR_HOLDEM_ROUND' })">
          다음 판
        </button>
      </div>

      <details :open="game.holdem.stats.played === 0 && !round ? true : undefined">
        <summary>4인 텍사스 홀덤 규칙 ({{ HOLDEM_CONFIG.rulesVersion }})</summary>
        <p>각자 2장의 비공개 홀카드를 받고, 공용 카드 5장(플랍 3장 · 턴 1장 · 리버 1장)과 합쳐 가장 높은 5장 포커 족보로 승부합니다.</p>
        <p>판 시작 시 10BB를 예약해 4스트리트 베팅을 진행하며, 스트리트당 최대 2회 레이즈 가능합니다. 정산 시 미사용 예약금과 획득 팟을 반환합니다.</p>
      </details>
    </div>
  </div>
</template>

<style scoped>
.holdem-wrap { display: grid; gap: 10px; }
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
  grid-template-columns: minmax(195px, 0.84fr) minmax(290px, 1.56fr) minmax(195px, 0.84fr);
  grid-template-areas:
    "north north north"
    "west center east"
    "south south south";
  gap: 8px;
  align-items: center;
}
.seat-west { grid-area: west; }
.seat-east { grid-area: east; }
.board-center { grid-area: center; min-width: 0; }
.seat-south { grid-area: south; }

.seat-card {
  display: grid;
  gap: 4px;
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
.anoko-box { width: clamp(68px, 9.5vw, 96px); height: clamp(68px, 9.5vw, 96px); flex: none; }

.seat-card.active, .player-seat.active { border-color: #f2cc76; box-shadow: 0 0 0 1.5px #f2cc7678; }
.seat-card.winner, .player-seat.winner { border-color: #7ee0a2; background: #133627eb; }
.seat-card.folded, .player-seat.folded { opacity: 0.62; }
.seat-head { display: flex; align-items: center; justify-content: space-between; gap: 5px; font-size: 0.82rem; }
.seat-name { font-weight: 800; color: #f5f1dc; display: inline-flex; align-items: center; gap: 5px; }
.role-badge {
  font-style: normal;
  font-size: 0.66rem;
  font-weight: 800;
  padding: 1px 5px;
  border-radius: 8px;
  background: #f2cc76;
  color: #1f241c;
}
.status-pill { font-size: 0.7rem; padding: 1px 6px; border-radius: 8px; background: #1d3530; color: #d6e4da; white-space: nowrap; }
.chip-stack-pill { font-size: 0.69rem; font-weight: 700; padding: 1px 6px; border-radius: 8px; background: #162624; border: 1px solid #c29c5a55; color: #f3d794; white-space: nowrap; font-variant-numeric: tabular-nums; }
.chip-stack-pill.busted { background: #612026; border-color: #f28d8d99; color: #ffe2e2; }
.hole-cards, .player-cards { display: flex; gap: 5px; align-items: flex-start; }
.mini-unit, .comm-unit { display: grid; justify-items: center; gap: 3px; }

.pcard { box-sizing: border-box; aspect-ratio: 2 / 3 !important; border-radius: 5px; flex: none; }
.pcard.sm { width: clamp(36px, 4.8vw, 50px); }
.pcard.board { width: clamp(44px, 5.4vw, 68px); border-radius: 6px; }
.pcard.md { width: clamp(68px, 9.2vw, 94px); border-radius: 7px; }
.face { background: transparent; filter: drop-shadow(0 2px 5px #0008); animation: deal-card 150ms ease-out; }
.card-img { width: 100%; height: 100%; object-fit: contain; display: block; }
.back { box-shadow: 0 2px 5px #0008; background-repeat: no-repeat; }
.empty { border: 1px dashed #d9d8b860; background: #0c252155; }
@keyframes deal-card { from { opacity: 0.65; transform: translateY(-3px); } }

.cap {
  display: inline-block;
  padding: 1px 6px;
  border-radius: 7px;
  background: #0d1d1be8;
  border: 1px solid #ffffff2b;
  color: #f7f3e0;
  font-size: 0.76rem;
  font-weight: 800;
  line-height: 1.2;
  white-space: nowrap;
}
.cap.sm { font-size: 0.68rem; padding: 0 4px; }
.cap.md { font-size: 0.88rem; padding: 2px 8px; }
.cap.red { color: #ff98a8; border-color: #ff98a84d; }

.seat-line {
  margin: 0;
  font-size: 0.75rem;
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
.seat-foot { display: flex; justify-content: space-between; align-items: center; gap: 6px; font-size: 0.74rem; color: var(--muted); font-variant-numeric: tabular-nums; }
.act-badge { padding: 1px 7px; border-radius: 7px; font-weight: 800; font-size: 0.72rem; }
.tone-calm { background: #1e3732; color: #dbe9df; }
.tone-warm { background: #5a4319; color: #ffe39b; }
.tone-hot { background: #7b2226; color: #ffd9d2; border: 1px solid #f29a8570; }
.tone-fold { background: #262e2d; color: #96a49d; }
.hand-badge { margin: 0; font-size: 0.76rem; font-weight: 800; color: var(--gold); }

/* Center Board */
.board-center {
  display: grid;
  justify-items: center;
  gap: 7px;
  padding: 10px 10px;
  border-radius: 22px;
  background: radial-gradient(circle at 50% 45%, #163d34e8, #0c231fe8);
  border: 2px solid #c29c5a88;
  box-shadow: inset 0 0 18px #0006, 0 4px 12px #0006;
  text-align: center;
}
.board-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 8px; }
.stage-pill { font-size: 0.75rem; font-weight: 800; padding: 2px 9px; border-radius: 10px; background: #112622; color: #cfe4d8; border: 1px solid #ffffff22; }
.pot-pill { font-size: 0.96rem; color: var(--gold); font-variant-numeric: tabular-nums; }
.community-row { display: flex; flex-wrap: nowrap; justify-content: center; gap: 5px; }
.callout-banner { margin: 0; padding: 3px 9px; border-radius: 9px; font-size: 0.77rem; font-weight: 800; }
.ai-read-chip { margin: 0; font-size: 0.68rem; color: #b7d2c4; opacity: 0.88; }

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
.player-info { display: grid; gap: 4px; min-width: 0; flex: 1; }
.player-hand-name { margin: 0; font-size: 1.05rem; font-weight: 800; color: var(--gold); }
.player-sub { margin: 0; font-size: 0.82rem; color: var(--muted); }
.player-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; font-size: 0.79rem; color: var(--muted); font-variant-numeric: tabular-nums; }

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
.lock-banner { border-color: #c29c5a88; }
.bet-copy { display: grid; gap: 2px; }
.bet-copy b, .settled strong { color: var(--gold); }
.bet-copy small, .actions small, details { color: var(--muted); }
.actions { display: flex; flex-wrap: wrap; gap: 6px; }
.actions small { display: block; font-size: 0.69rem; }
.actions .primary small { color: #25372c; }
.actions .chip { border-style: dashed; }
.actions .chip[aria-pressed="true"] { background: #3d554d; border-color: var(--gold); color: #fff4d1; }
.btn-warm { background: #3f3822 !important; border-color: #c9a857 !important; color: #ffebc0 !important; }
.btn-hot { background: #5a2722 !important; border-color: #e07b6a !important; color: #ffe0d8 !important; }
.btn-pot { background: #732028 !important; border-color: #ff9c82 !important; color: #fff0d8 !important; }
details { font-size: 0.8rem; }
details summary { width: fit-content; cursor: pointer; }
details p { margin: 4px 0 0; }

@media (max-width: 660px) {
  .arena-grid {
    grid-template-columns: 1fr;
    grid-template-areas: "north" "west" "east" "center" "south";
  }
  .seat-north { width: 100%; }
  .player-seat { flex-wrap: wrap; }
}
</style>
