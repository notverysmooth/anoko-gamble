<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import DealerPortrait from '../blackjack/DealerPortrait.vue'
import { tableArt } from '../blackjack/blackjackArt'
import type { Equipped } from '../blackjack/blackjackCatalog'
import type { Game, GameId, Move } from '../blackjack/blackjackEngine'
import MobAvatar from '../mob/MobAvatar.vue'
import MobReaction from '../mob/MobReaction.vue'
import { useSoloReaction } from '../mob/mobReactions'
import type { MobPose } from '../mob/mobWardrobe'
import PokerReview from './PokerReview.vue'
import { playingCardUrl } from './pokerArt'
import { validPokerBet } from './pokerEngine'
import {
  POKER_CONFIG,
  POKER_HAND_CODES,
  POKER_HAND_NAMES,
  POKER_PAYTABLES,
  type PokerHandKind,
} from './pokerRules'

const props = defineProps<{
  game: Game
  locked: boolean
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
const selectedBet = ref<number>(POKER_CONFIG.betOptions[0] ?? 10)
const holdMask = ref(0)
const tableStyle = { backgroundImage: `url("${tableArt}")` }
const money = (n: number) => n.toLocaleString('ko-KR')
const profit = (n: number) => (n > 0 ? '+' : '') + money(n)

const round = computed(() => props.game.poker.round)
const playerReaction = useSoloReaction(round)
const otherGameActive = computed(() => props.activeGame !== null && props.activeGame !== 'poker')
const otherGameLabel = computed(() => (props.activeGame === 'blackjack' ? '블랙잭' : '2장 섯다'))

watch(
  () => round.value?.id,
  () => {
    holdMask.value = round.value?.phase === 'SETTLED' ? round.value.holdMask : 0
  },
  { immediate: true },
)

const maxAllowedPokerBet = computed(() =>
  Math.floor(Math.min(props.game.wallet, props.betCap) / POKER_CONFIG.minBet) * POKER_CONFIG.minBet,
)
const visibleBetOptions = computed(() => {
  const cap = props.betCap
  if (cap >= 50000) return [10, 100, 500, 1000, 5000, 10000, 20000, 50000]
  if (cap >= 15000) return [10, 50, 100, 500, 1000, 5000, 10000]
  if (cap >= 5000) return [10, 50, 100, 200, 500, 1000, 2000, 5000]
  return [10, 20, 50, 100, 200, 500, 1000, 2000]
})

watch(
  () => [props.game.wallet, props.betCap, round.value?.id] as const,
  () => {
    if (round.value) return
    if (!validPokerBet(selectedBet.value, props.game.wallet, props.betCap)) {
      const firstValid = visibleBetOptions.value.find(b => validPokerBet(b, props.game.wallet, props.betCap))
        ?? POKER_CONFIG.betOptions.find(b => validPokerBet(b, props.game.wallet, props.betCap))
      if (firstValid !== undefined) selectedBet.value = firstValid
      else if (maxAllowedPokerBet.value >= POKER_CONFIG.minBet) selectedBet.value = maxAllowedPokerBet.value
    }
  },
  { immediate: true },
)

const activeBet = computed(() => round.value?.bet ?? selectedBet.value)
const activePaytableVersion = computed(() => round.value?.paytableVersion ?? POKER_CONFIG.paytableVersion)
const paytableRows = computed(() => {
  const table = POKER_PAYTABLES[activePaytableVersion.value]
  return [...POKER_HAND_CODES]
    .filter((k): k is Exclude<PokerHandKind, 'nothing'> => k !== 'nothing')
    .reverse()
    .map(kind => ({
      kind,
      name: POKER_HAND_NAMES[kind],
      mult: table[kind],
      chips: table[kind] * activeBet.value,
    }))
})

function isHeld(index: number): boolean {
  const mask = round.value?.phase === 'SETTLED' ? round.value.holdMask : holdMask.value
  return (mask & (1 << index)) !== 0
}

function toggleHold(index: number) {
  if (props.locked || round.value?.phase !== 'HOLD') return
  holdMask.value ^= 1 << index
}

const heldCount = computed(() => {
  let c = 0
  for (let i = 0; i < 5; i++) if ((holdMask.value & (1 << i)) !== 0) c++
  return c
})

const drawCount = computed(() => 5 - heldCount.value)
const drawButtonLabel = computed(() => (drawCount.value === 0 ? '그대로 확정' : `${drawCount.value}장 교체`))

const dealerPose = computed(() => {
  const r = round.value
  if (!r) return 'dealer_ready'
  if (r.phase === 'HOLD') return 'thinking_peek'
  if (r.payout > r.bet) return 'player_blackjack'
  if (r.payout === r.bet) return 'serious_tie'
  return 'player_bust'
})

const dealerSpeech = computed(() => {
  const r = round.value
  if (!r) return '파파!'
  if (r.phase === 'HOLD') return '파야?'
  if (r.handKind === 'royal_flush' || r.handKind === 'straight_flush') return '파야이야!!'
  if (r.payout > r.bet) return '파야이야!'
  if (r.payout === r.bet) return '파… 파.'
  return '파파.'
})

const playerMobName = computed(() => round.value?.playerName ?? props.game.mobWardrobe.playerName)
const playerMobOutfit = computed(() => round.value?.playerOutfit ?? props.game.mobWardrobe.outfit)
const playerMobPose = computed<MobPose>(() => {
  const r = round.value
  if (!r) return 'idle'
  if (r.phase === 'HOLD') return 'thinking'
  return r.net >= 0 ? 'win' : 'bust'
})

function onKeyDown(event: KeyboardEvent) {
  if (props.locked || round.value?.phase !== 'HOLD' || event.repeat) return
  if (event.ctrlKey || event.metaKey || event.altKey) return
  if (event.target instanceof Element && event.target.closest('input,select,textarea,[contenteditable]')) return
  if (event.key >= '1' && event.key <= '5') {
    toggleHold(Number(event.key) - 1)
    event.preventDefault()
  }
}

onMounted(() => window.addEventListener('keydown', onKeyDown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeyDown))
</script>

<template>
  <div class="poker-wrap">
    <div class="felt" :data-felt="equipped.table" :class="{ reduced }">
      <div class="texture" :style="tableStyle" aria-hidden="true" />

      <div class="poker-top">
        <div class="dealer">
          <div class="dealer-art">
            <DealerPortrait :pose="dealerPose" :reduced="reduced" :running="running" :equipped="equipped" />
          </div>
          <p class="speech">{{ dealerSpeech }}</p>
        </div>
        <div class="stage-head">
          <div class="poker-mob-chip" :title="playerMobName">
            <MobReaction :cue="playerReaction" :reduced="reduced" :running="running">
              <MobAvatar class="poker-mob-avatar" :outfit="playerMobOutfit" :pose="playerMobPose" :label="playerMobName" variant="player" />
            </MobReaction>
            <span>{{ playerMobName }}</span>
          </div>
          <span class="stage-title">5장 포커 · Jacks or Better 9/6</span>
          <strong v-if="round?.phase === 'SETTLED' && round.handName" class="hand-result">{{ round.handName }}</strong>
          <span v-else-if="round?.phase === 'HOLD'" class="hold-hint">보관할 카드를 클릭하세요 (키 1~5)</span>
          <span v-else class="hold-hint">베팅 금액을 선택하고 시작하세요.</span>
        </div>
      </div>

      <div class="card-row" role="group" aria-label="포커 패 5장">
        <template v-if="round">
          <div v-for="(card, i) in round.hand" :key="i" class="card-col">
            <button
              v-if="round.phase === 'HOLD'"
              type="button"
              class="poker-card-btn"
              :class="{ held: isHeld(i) }"
              :aria-pressed="isHeld(i)"
              :aria-label="`${i + 1}번 카드 ${suitNames[card.suit]} ${card.rank} ${isHeld(i) ? '보관됨' : '교체 예정'}`"
              :disabled="locked"
              @click="toggleHold(i)"
            >
              <span class="hold-badge" :class="{ on: isHeld(i) }">{{ isHeld(i) ? '보관' : '교체' }}</span>
              <span class="card face" aria-hidden="true">
                <img class="card-img" :src="playingCardUrl(card.suit, card.rank)" alt="" draggable="false" />
              </span>
              <span class="card-caption" :class="{ red: card.suit === '♥' || card.suit === '♦' }" aria-hidden="true">
                {{ card.rank }}{{ card.suit }}
              </span>
            </button>
            <div v-else class="settled-card">
              <span class="hold-badge" :class="{ on: isHeld(i), swapped: !isHeld(i) }">{{ isHeld(i) ? '보관' : '교체됨' }}</span>
              <div
                class="card face"
                role="img"
                :aria-label="`${suitNames[card.suit]} ${card.rank}`"
              >
                <img class="card-img" :src="playingCardUrl(card.suit, card.rank)" alt="" draggable="false" />
              </div>
              <span class="card-caption" :class="{ red: card.suit === '♥' || card.suit === '♦' }" aria-hidden="true">
                {{ card.rank }}{{ card.suit }}
              </span>
            </div>
          </div>
        </template>
        <template v-else>
          <div v-for="n in 5" :key="n" class="card-col">
            <div class="card empty" aria-hidden="true" />
          </div>
        </template>
      </div>

      <!-- Full-width Compact Paytable -->
      <ul class="paytable" aria-label="족보별 총 반환 지급표">
        <li
          v-for="row in paytableRows"
          :key="row.kind"
          :class="{ hit: round?.phase === 'SETTLED' && round.handKind === row.kind }"
        >
          <span>{{ row.name }}</span>
          <span>×{{ row.mult }}</span>
          <strong>{{ money(row.chips) }}</strong>
        </li>
      </ul>
    </div>

    <!-- Controls -->
    <div class="controls">
      <div v-if="!round && otherGameActive" class="bet-section lock-banner" role="status">
        <div class="bet-copy">
          <strong>{{ otherGameLabel }} 판이 진행 중입니다.</strong>
          <small>공용 칩 보호를 위해 진행 중인 판을 마친 뒤 포커를 시작할 수 있습니다.</small>
        </div>
        <button type="button" class="primary" @click="emit('jump', activeGame!)">{{ otherGameLabel }} 이어하기</button>
      </div>

      <div v-else-if="!round" class="bet-section">
        <div class="bet-copy">
          <strong>첫 베팅 <b>{{ money(selectedBet) }}칩</b></strong>
          <small>첫 베팅 상한 {{ money(betCap) }}칩 · {{ tierName }} (총재산 {{ money(totalWealth) }}칩)</small>
        </div>
        <div class="actions">
          <button
            v-for="bet in visibleBetOptions"
            :key="bet"
            type="button"
            class="chip"
            :aria-pressed="selectedBet === bet"
            :disabled="locked || !validPokerBet(bet, game.wallet, betCap)"
            @click="selectedBet = bet"
          >
            {{ money(bet) }}칩
          </button>
          <button
            type="button"
            class="chip"
            :aria-pressed="maxAllowedPokerBet >= POKER_CONFIG.minBet && selectedBet === maxAllowedPokerBet && !visibleBetOptions.includes(selectedBet)"
            :disabled="locked || maxAllowedPokerBet < POKER_CONFIG.minBet || selectedBet === maxAllowedPokerBet"
            @click="selectedBet = maxAllowedPokerBet"
          >
            최대
          </button>
          <button
            type="button"
            class="primary"
            :disabled="locked || !validPokerBet(selectedBet, game.wallet, betCap)"
            @click="emit('move', { type: 'START_POKER', bet: selectedBet })"
          >
            게임 시작
          </button>
        </div>
      </div>

      <div v-else-if="round.phase === 'HOLD'" class="bet-section">
        <div class="bet-copy">
          <strong>베팅 {{ money(round.bet) }}칩 · 보관 {{ heldCount }}장 / 교체 {{ drawCount }}장</strong>
          <small>교체 또는 그대로 확정은 1회만 진행합니다.</small>
        </div>
        <div class="actions">
          <button type="button" :disabled="locked || heldCount === 0" @click="holdMask = 0">보관 해제</button>
          <button
            type="button"
            class="primary"
            :disabled="locked"
            @click="emit('move', { type: 'DRAW_POKER', holdMask })"
          >
            {{ drawButtonLabel }}
          </button>
        </div>
      </div>

      <div v-else-if="round.phase === 'SETTLED'" class="bet-section settled">
        <div class="bet-copy" role="status">
          <strong>{{ round.handName }} (×{{ round.multiplier }})</strong>
          <small>순손익 {{ profit(round.net) }}칩 · 총 반환 {{ money(round.payout) }}칩</small>
        </div>
        <button
          type="button"
          class="primary"
          :disabled="locked"
          @click="emit('move', { type: 'CLEAR_POKER_ROUND' })"
        >
          다음 판
        </button>
      </div>

      <PokerReview
        v-if="round?.phase === 'SETTLED'"
        :key="round.id"
        :round="round"
        :equipped="equipped"
        :reduced="reduced"
        :running="running"
      />

      <details :open="game.poker.stats.played === 0 && !round ? true : undefined">
        <summary>5장 포커 규칙 ({{ POKER_CONFIG.paytableVersion }})</summary>
        <p>조커 없는 52장 덱에서 5장을 받아 원하는 카드를 보관한 뒤, 나머지 카드를 1회 교체합니다. 처음 받은 5장은 교체 풀에 다시 들어가지 않습니다.</p>
        <p>지급표 배수는 원금 포함 총 반환입니다. J·Q·K·A 원페어는 1배(본전), 투페어 2배, 로열 플러시 800배를 지급합니다. 판 종료 후 32가지 보관 전수 복기를 열 수 있습니다.</p>
      </details>
    </div>
  </div>
</template>

<style scoped>
.poker-wrap { display: grid; gap: 10px; }
.felt {
  isolation: isolate;
  position: relative;
  display: grid;
  gap: 8px;
  padding: 10px 14px;
  background: #0c2e28;
  border: 1px solid #a58c54;
  border-radius: 12px;
  overflow: hidden;
}
.texture { position: absolute; inset: 0; z-index: -1; background-size: cover; background-position: 50% 55%; }
.texture::after { content: ''; position: absolute; inset: 0; background: linear-gradient(180deg, #0b211d58, #091c18d4); }
.felt[data-felt="felt_wine"] .texture { filter: hue-rotate(219deg) saturate(0.8); }
.felt[data-felt="felt_midnight"] .texture { filter: hue-rotate(95deg) saturate(0.62); }

.poker-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.dealer {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.dealer-art {
  width: clamp(104px, 16vw, 134px);
  height: clamp(104px, 16vw, 134px);
  flex: none;
}
.speech {
  margin: 0;
  padding: 5px 12px;
  min-height: 1.35em;
  width: fit-content;
  border-radius: 11px;
  font-size: 0.9rem;
  font-weight: 700;
  color: #fff0c4;
  background: #142a26e8;
  white-space: nowrap;
}

.stage-head {
  display: grid;
  justify-items: end;
  gap: 3px;
  text-align: right;
  font-size: 0.84rem;
  color: #e7ebdf;
}
.poker-mob-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 8px 3px 4px;
  border-radius: 10px;
  background: #102521d9;
  border: 1px solid #f2cc7655;
  font-size: 0.76rem;
  font-weight: 700;
  color: #f6e7bb;
}
.poker-mob-avatar {
  width: 38px !important;
  height: 38px !important;
  border-radius: 8px !important;
}
.stage-title { font-weight: 700; }
.hand-result {
  padding: 2px 10px;
  border-radius: 14px;
  background: #101a18e6;
  border: 1px solid #f2cc7688;
  color: var(--gold);
}
.hold-hint { color: var(--muted); font-size: 0.78rem; }

.card-row {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 10px;
  align-items: end;
  padding: 4px 2px 2px;
}
.card-col {
  display: grid;
  justify-items: center;
}
.poker-card-btn {
  padding: 0 !important;
  border: 0 !important;
  background: transparent !important;
  display: grid;
  justify-items: center;
  gap: 5px;
  width: 100%;
  transition: transform 120ms ease;
}
.poker-card-btn:hover:not(:disabled) { background: transparent !important; transform: translateY(-2px); }
.poker-card-btn.held { transform: translateY(-6px); }
.settled-card {
  display: grid;
  justify-items: center;
  gap: 5px;
  width: 100%;
}

.hold-badge {
  font-size: 0.72rem;
  font-weight: 800;
  padding: 1px 8px;
  border-radius: 8px;
  background: #172a26;
  color: var(--muted);
  border: 1px solid #ffffff28;
}
.hold-badge.on {
  background: var(--gold);
  color: #1f251d;
  border-color: #ffe49c;
}
.hold-badge.swapped {
  background: #233c38;
  color: #b7e2d3;
}

.card {
  box-sizing: border-box;
  display: block;
  width: min(100%, clamp(70px, 15.2vw, 124px));
  aspect-ratio: 2 / 3 !important;
  border-radius: 8px;
  flex: none;
}
.face {
  position: relative;
  background: transparent;
  filter: drop-shadow(0 3px 6px #0008);
  animation: deal-card 150ms ease-out;
}
.card-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}
.poker-card-btn.held .face {
  box-shadow: 0 0 0 2.5px #f2cc76, 0 6px 12px #0009;
  border-radius: 8px;
}
.empty { border: 1px dashed #d9d8b87b; background: #0c252141; }
@keyframes deal-card { from { opacity: 0.65; transform: translateY(-3px); } }

.card-caption {
  display: inline-block;
  padding: 2px 9px;
  border-radius: 9px;
  background: #0d1d1be8;
  border: 1px solid #ffffff2e;
  color: #f7f3e0;
  font-size: 0.92rem;
  font-weight: 800;
  line-height: 1.2;
  letter-spacing: 0.02em;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.card-caption.red {
  color: #ff98a8;
  border-color: #ff98a84d;
}

.paytable {
  list-style: none;
  margin: 0;
  padding: 6px 9px;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 3px 10px;
  border-radius: 8px;
  background: #0d1d1bd8;
  border: 1px solid #ffffff1c;
  font-size: 0.74rem;
  font-variant-numeric: tabular-nums;
}
.paytable li {
  display: grid;
  grid-template-columns: 1fr auto auto;
  gap: 5px;
  padding: 2px 4px;
  border-radius: 4px;
  color: var(--muted);
  white-space: nowrap;
}
.paytable li strong { color: #f5f1dc; }
.paytable li.hit {
  background: #4b3d1e;
  color: #fff2c4;
}
.paytable li.hit strong { color: var(--gold); }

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
.bet-copy small, details { color: var(--muted); }
.actions { display: flex; flex-wrap: wrap; gap: 6px; }
.actions .chip { border-style: dashed; }
.actions .chip[aria-pressed="true"] {
  background: #3d554d;
  border-color: var(--gold);
  color: #fff4d1;
}
details { font-size: 0.8rem; }
details summary { width: fit-content; cursor: pointer; }
details p { margin: 4px 0 0; }

@media (max-width: 560px) {
  .poker-top { flex-wrap: wrap; }
  .stage-head { justify-items: start; text-align: left; }
  .card-row { gap: 5px; }
  .card-caption { font-size: 0.78rem; padding: 1px 6px; }
  .paytable { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
