<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { describePlayerRead } from '../ai/adaptiveAi'
import HoldemTable from '../holdem/HoldemTable.vue'
import AnokoHatDrop from '../mob/AnokoHatDrop.vue'
import MobAvatar from '../mob/MobAvatar.vue'
import MobReaction from '../mob/MobReaction.vue'
import { useSoloReaction } from '../mob/mobReactions'
import MobStudio from '../mob/MobStudio.vue'
import type { CutsceneRecord } from '../mob/mobNames'
import PokerTable from '../poker/PokerTable.vue'
import SeotdaTable from '../seotda/SeotdaTable.vue'
import type { SeotdaSettlement } from '../seotda/seotdaEngine'
import BlackjackReview from './BlackjackReview.vue'
import BlackjackShop from './BlackjackShop.vue'
import BlackjackTable from './BlackjackTable.vue'
import BlackjackVault from './BlackjackVault.vue'
import DealerPortrait from './DealerPortrait.vue'
import { spriteStyle, tableArt } from './blackjackArt'
import { defaultEquipment, type Item } from './blackjackCatalog'
import { claimSceneEvent, useBlackjackSound, useDealer, type ScenePose } from './blackjackEffects'
import {
  activeGameOf,
  canDouble,
  canShop,
  gameBetCap,
  gameMaxFirstBet,
  gameTotalWealth,
  hasCompleteDecisionLog,
  MIN_BET,
  score,
  validBet,
  type Game,
  type GameId,
  type Move,
  type Preferences,
  type Result,
} from './blackjackEngine'
import { hasLiquidAssets, tierForWealth, WEALTH_CONFIG, type AssetTrade } from './blackjackWealth'
import { useBlackjack } from './useBlackjack'

type Pane = 'table' | 'seotda' | 'holdem' | 'poker' | 'mob' | 'shop' | 'vault' | 'history' | 'settings'

const { game, busy, readOnly, hostHidden, error, notice, damaged, move } = useBlackjack()
const pane = ref<Pane>('table')
const historyGame = ref<GameId>('blackjack')
const scroll = ref<HTMLElement>()
const confirmReset = ref(false)
const visible = computed(() => !hostHidden.value)
const media = matchMedia('(prefers-reduced-motion: reduce)')
const systemReduced = ref(media.matches)
const reduced = computed(() => systemReduced.value || (game.value?.preferences.reducedMotion ?? false))
const tableOpen = computed(() => pane.value === 'table')
const equipment = computed(() => game.value?.equipped ?? defaultEquipment)
const round = computed(() => game.value?.round)
const playerReaction = useSoloReaction(round)
const activeGame = computed<GameId | null>(() => (game.value ? activeGameOf(game.value) : null))
const otherGameOnBlackjack = computed(() => activeGame.value !== null && activeGame.value !== 'blackjack')
const otherGameLabelOnBlackjack = computed(() => {
  if (activeGame.value === 'seotda') return '섯다'
  if (activeGame.value === 'holdem') return '홀덤'
  return '5장 포커'
})

const reviewableRound = computed(() => {
  const current = round.value
  return current?.phase === 'SETTLED' && hasCompleteDecisionLog(current) ? current : null
})
const { pose, line, resetIdle } = useDealer(game, tableOpen, visible, reduced)
const sound = useBlackjackSound()
const wager = ref(50)
const steps = ref<number[]>([])
const locked = computed(() => busy.value || readOnly.value || !!error.value)
const resultLabels: Record<Result, string> = { loss: '패배', push: '푸시 · 무승부', win: '승리', blackjack: '블랙잭!' }
const seotdaReasonLabels: Record<SeotdaSettlement['reason'], string> = {
  fold_win: '단독 생존',
  amhaeng: '암행어사',
  ddangjabi: '땡잡이',
  rank: '족보 승부',
  tie_limit: '동률 분할',
}
const money = (n: number) => n.toLocaleString('ko-KR')
const net = computed(() => round.value ? round.value.payout - round.value.totalBet : 0)
const profit = (n: number) => (n > 0 ? '+' : '') + money(n)
const tableStyle = { backgroundImage: `url("${tableArt}")` }

const navTabs: readonly { key: Pane; label: string; gameId?: GameId }[] = [
  { key: 'table', label: '블랙잭', gameId: 'blackjack' },
  { key: 'seotda', label: '섯다', gameId: 'seotda' },
  { key: 'holdem', label: '홀덤', gameId: 'holdem' },
  { key: 'poker', label: '5장 포커', gameId: 'poker' },
  { key: 'mob', label: '내 모브' },
  { key: 'shop', label: '상점' },
  { key: 'vault', label: '금고' },
  { key: 'history', label: '기록' },
  { key: 'settings', label: '설정' },
]

const totalWealthValue = computed(() => game.value ? gameTotalWealth(game.value) : 0)
const currentTier = computed(() => tierForWealth(totalWealthValue.value))
const betCap = computed(() => game.value ? gameBetCap(game.value) : WEALTH_CONFIG.tiers[0]!.maxBet)
const maxAllowedBet = computed(() => game.value ? gameMaxFirstBet(game.value) : 0)
const chipButtons = computed(() => {
  if (betCap.value >= 15000) return [50, 100, 500, 1000, 5000]
  if (betCap.value >= 5000) return [10, 50, 100, 500, 1000]
  return [10, 50, 100, 500]
})
const needsRefill = computed(() => !!game.value && canShop(game.value) && game.value.wallet < MIN_BET && totalWealthValue.value < WEALTH_CONFIG.refillThreshold)
const needsVaultLiquidation = computed(() => !!game.value && canShop(game.value) && game.value.wallet < MIN_BET
  && totalWealthValue.value >= WEALTH_CONFIG.refillThreshold && hasLiquidAssets(game.value.wealth))

const aiSummary = computed(() => (game.value ? describePlayerRead(game.value.aiMemory) : ''))

const CUTSCENE_SEEN_KEY = 'anoko-gamble-standalone-cutscene-seen-v1'
function loadSeenCutscenes(): Set<string> {
  try {
    const raw = localStorage.getItem(CUTSCENE_SEEN_KEY)
    if (raw) {
      const arr = JSON.parse(raw)
      if (Array.isArray(arr)) return new Set(arr.filter((x): x is string => typeof x === 'string'))
    }
  } catch {}
  return new Set()
}
function saveSeenCutscenes(set: Set<string>) {
  try { localStorage.setItem(CUTSCENE_SEEN_KEY, JSON.stringify([...set].slice(-64))) } catch {}
}

const seenCutsceneIds = loadSeenCutscenes()
const activeCutscene = ref<CutsceneRecord | null>(null)
const cutsceneFastForwarded = ref(false)
const cutsceneDone = ref(false)

function isCutsceneForSettledRound(g: Game, c: CutsceneRecord): boolean {
  if (c.gameId === 'blackjack') return g.round?.phase === 'SETTLED' && g.round.id === c.roundId
  if (c.gameId === 'seotda') return g.seotda.round?.phase === 'SETTLED' && g.seotda.round.id === c.roundId
  if (c.gameId === 'holdem') return g.holdem.round?.phase === 'SETTLED' && g.holdem.round.id === c.roundId
  return g.poker.round?.phase === 'SETTLED' && g.poker.round.id === c.roundId
}

const currentPaneGameId = computed<GameId | null>(() => {
  if (pane.value === 'table') return 'blackjack'
  if (pane.value === 'seotda' || pane.value === 'holdem' || pane.value === 'poker') return pane.value
  return null
})

watch(() => game.value?.lastCutscene, c => {
  const g = game.value
  if (!g || !c || !isCutsceneForSettledRound(g, c)) return
  if (seenCutsceneIds.has(c.roundId)) return
  seenCutsceneIds.add(c.roundId)
  saveSeenCutscenes(seenCutsceneIds)
  cutsceneDone.value = c.fastForwarded || reduced.value
  cutsceneFastForwarded.value = c.fastForwarded
  activeCutscene.value = c
})

function skipActiveCutscene() {
  cutsceneFastForwarded.value = true
  cutsceneDone.value = true
}

function dismissCutscene() {
  activeCutscene.value = null
}

let initialPaneSynced = false
watch(
  () => game.value,
  loaded => {
    if (!loaded || initialPaneSynced) return
    initialPaneSynced = true
    const currentActive = activeGameOf(loaded)
    if (currentActive === 'seotda') pane.value = 'seotda'
    else if (currentActive === 'holdem') pane.value = 'holdem'
    else if (currentActive === 'poker') pane.value = 'poker'
  },
  { immediate: true },
)

type ShopScene = { pose: ScenePose; key: string; detail: string }
const shopScene = ref<ShopScene | null>(null)
const shopSceneQueue = ref<ShopScene[]>([])
const vaultScene = ref<{ key: string; tierName: string } | null>(null)
const purchaseNote = ref('')
const pendingVaultBadge = ref(false)

let reducedChainTimer: number | undefined

function clearScenes() {
  clearTimeout(reducedChainTimer)
  reducedChainTimer = undefined
  shopScene.value = null
  shopSceneQueue.value = []
  vaultScene.value = null
  purchaseNote.value = ''
}

function advanceShopScene() {
  if (reduced.value) return
  const next = shopSceneQueue.value.shift() ?? null
  shopScene.value = next
}

function finishVaultScene() {
  if (!reduced.value) vaultScene.value = null
}

function tradeSceneOf(trade: AssetTrade): ShopScene | null {
  switch (trade.kind) {
    case 'BUY_COIN':
      return { pose: 'scene_coin_buy', key: trade.id, detail: `금화 ${trade.qty}개 구매 (${money(trade.chipDelta)}칩)` }
    case 'EXCHANGE_BAR':
      return { pose: 'scene_gold_bar_drop', key: trade.id, detail: `금괴 ${trade.qty}개 교환 (-${trade.qty * WEALTH_CONFIG.coinsPerGoldBar}금화)` }
    case 'EXCHANGE_COIN':
      return { pose: 'scene_bar_exchange', key: trade.id, detail: `금화 ${trade.coinDelta}개 교환 (-${trade.qty}금괴)` }
    case 'BUY_BOND':
      return { pose: 'scene_bond_stamp', key: trade.id, detail: `채권 ${trade.qty}장 매입 (${money(trade.chipDelta)}칩)` }
    case 'REDEEM_BOND':
      return {
        pose: 'scene_bond_stamp',
        key: trade.id,
        detail: trade.early
          ? `채권 조기 상환 (+${money(trade.chipDelta)}칩 · 포기 이자 ${money(trade.forfeitedInterest ?? 0)}칩)`
          : `채권 만기 상환 (+${money(trade.chipDelta)}칩)`,
      }
    default:
      return null
  }
}

function triggerVaultSceneIfPending() {
  const evt = game.value?.wealth.lastVaultEvent
  if (!evt) return
  if (pane.value === 'vault' && claimSceneEvent('vault:' + evt.id)) {
    const tierInfo = WEALTH_CONFIG.tiers.find(t => t.id === evt.tier) ?? currentTier.value
    vaultScene.value = { key: evt.id, tierName: tierInfo.name }
    pendingVaultBadge.value = false
  }
}

watch(() => game.value?.wealth.lastVaultEvent?.id, (eventId, before) => {
  if (!eventId || eventId === before) return
  const evt = game.value?.wealth.lastVaultEvent
  if (!evt) return
  const latestTrade = game.value?.wealth.recentTrades.at(-1)
  if (pane.value === 'shop' && latestTrade?.id === eventId) return
  if (pane.value === 'vault') {
    triggerVaultSceneIfPending()
  } else {
    pendingVaultBadge.value = true
  }
})

function refillWager() {
  const maxBet = maxAllowedBet.value
  wager.value = Math.min(50, maxBet)
  steps.value = []
}
watch(() => [game.value?.wallet, betCap.value] as const, ([wallet, cap], previous) => {
  const allowed = Math.floor(Math.min(wallet ?? 0, cap) / MIN_BET) * MIN_BET
  if (previous?.[0] === undefined || (!round.value && (wager.value > allowed || wager.value < MIN_BET))) refillWager()
})
function selectChip(amount: number) {
  if (locked.value || !game.value || !validBet(wager.value + amount, game.value.wallet, betCap.value)) return
  steps.value.push(wager.value)
  wager.value += amount
  resetIdle()
  beep('chip')
}
function selectMaxBet() {
  if (locked.value || !game.value || maxAllowedBet.value < MIN_BET || wager.value === maxAllowedBet.value) return
  steps.value.push(wager.value)
  wager.value = maxAllowedBet.value
  resetIdle()
  beep('chip')
}
function undoChip() {
  wager.value = steps.value.pop() ?? Math.min(wager.value, MIN_BET)
  resetIdle()
}
function beep(effect: 'card' | 'chip' | 'result') {
  const p = game.value?.preferences
  if (p?.sound) sound.play(effect, p.volume)
}
function play(action: Move) {
  if (locked.value) return
  clearScenes()
  resetIdle()
  if (action.type === 'REFILL' || action.type === 'START_SEOTDA' || action.type === 'START_POKER' || action.type === 'START_HOLDEM') {
    beep('chip')
  } else if (action.type === 'SEOTDA_ACTION') {
    beep(action.action === 'CHECK' || action.action === 'FOLD' ? 'card' : 'chip')
  } else if (action.type === 'HOLDEM_ACTION') {
    beep(action.action === 'CHECK' || action.action === 'FOLD' ? 'card' : 'chip')
  } else if (
    action.type !== 'NEXT_ROUND'
    && action.type !== 'CLEAR_SEOTDA_ROUND'
    && action.type !== 'CLEAR_POKER_ROUND'
    && action.type !== 'CLEAR_HOLDEM_ROUND'
    && action.type !== 'STEP_SEOTDA_NPC'
    && action.type !== 'STEP_HOLDEM_NPC'
  ) {
    beep('card')
  }
  if (action.type === 'NEXT_ROUND' || action.type === 'CLEAR_SEOTDA_ROUND' || action.type === 'CLEAR_POKER_ROUND' || action.type === 'CLEAR_HOLDEM_ROUND' || action.type === 'REFILL') {
    activeCutscene.value = null
  }
  void move(action).then(applied => {
    if (applied && (action.type === 'NEXT_ROUND' || action.type === 'REFILL')) refillWager()
  })
}
function shop(action: 'BUY' | 'EQUIP', item: Item) {
  if (locked.value) return
  if (action === 'BUY') beep('chip')
  void move({ type: action, item }).then(applied => {
    if (applied && action === 'BUY') {
      shopScene.value = null
      shopSceneQueue.value = []
      purchaseNote.value = '파파!'
    }
  })
}
function assetTrade(action: Move) {
  if (locked.value) return
  beep('chip')
  void move(action).then(applied => {
    if (!applied || !game.value) return
    const latest = game.value.wealth.recentTrades.at(-1)
    if (!latest) return
    if (pane.value === 'shop') {
      const nextScene = tradeSceneOf(latest)
      if (nextScene && claimSceneEvent('trade:' + latest.id)) {
        purchaseNote.value = ''
        shopSceneQueue.value = []
        shopScene.value = nextScene
        const evt = game.value.wealth.lastVaultEvent
        if (evt && evt.id === latest.id && claimSceneEvent('vault:' + evt.id)) {
          const tierInfo = WEALTH_CONFIG.tiers.find(t => t.id === evt.tier) ?? currentTier.value
          const vaultStep: ShopScene = {
            pose: 'scene_vault_tier',
            key: evt.id + ':vault',
            detail: `${tierInfo.name} 최초 도달 · 첫 베팅 상한 ${money(tierInfo.maxBet)}칩`,
          }
          if (reduced.value) {
            clearTimeout(reducedChainTimer)
            reducedChainTimer = window.setTimeout(() => { shopScene.value = vaultStep }, 650)
          } else {
            shopSceneQueue.value.push(vaultStep)
          }
        }
      } else if (latest.kind === 'SELL_COIN') {
        shopScene.value = null
        shopSceneQueue.value = []
        purchaseNote.value = '파파!'
      }
    } else if (pane.value === 'vault') {
      triggerVaultSceneIfPending()
    }
  })
}
watch(() => round.value?.phase, (phase, before) => {
  if (phase === 'SETTLED' && before && tableOpen.value) {
    if (game.value?.lastCutscene?.roundId !== round.value?.id) beep('result')
  }
})
watch(() => game.value?.seotda.round?.phase, (phase, before) => {
  if (phase === 'SETTLED' && before && pane.value === 'seotda') {
    if (game.value?.lastCutscene?.roundId !== game.value?.seotda.round?.id) beep('result')
  }
})
watch(() => game.value?.holdem.round?.phase, (phase, before) => {
  if (phase === 'SETTLED' && before && pane.value === 'holdem') {
    if (game.value?.lastCutscene?.roundId !== game.value?.holdem.round?.id) beep('result')
  }
})
watch(() => game.value?.poker.round?.phase, (phase, before) => {
  if (phase === 'SETTLED' && before && pane.value === 'poker') {
    if (game.value?.lastCutscene?.roundId !== game.value?.poker.round?.id) beep('result')
  }
})
function preference<K extends keyof Preferences>(key: K, value: Preferences[K]) {
  if (!game.value || locked.value) return
  if (key === 'sound') {
    if (value) sound.play('chip', game.value.preferences.volume)
    else sound.pause()
  }
  void move({ type: 'PREFERENCES', preferences: { ...game.value.preferences, [key]: value } })
}
function openPane(next: Pane) {
  if (next === 'history') {
    if (pane.value === 'seotda') historyGame.value = 'seotda'
    else if (pane.value === 'holdem') historyGame.value = 'holdem'
    else if (pane.value === 'poker') historyGame.value = 'poker'
    else if (pane.value === 'table') historyGame.value = 'blackjack'
  }
  pane.value = next
  confirmReset.value = false
  clearScenes()
  if (next === 'vault') triggerVaultSceneIfPending()
  if (scroll.value) scroll.value.scrollTop = 0
}
function jumpToGame(target: GameId) {
  openPane(target === 'blackjack' ? 'table' : target)
}
function keyDown(event: KeyboardEvent) {
  if (!tableOpen.value || round.value?.phase !== 'PLAYER_TURN' || locked.value || event.repeat
    || event.ctrlKey || event.metaKey || event.altKey
    || (event.target instanceof Element && event.target.closest('input,select,textarea,[contenteditable]'))) return
  const key = event.key.toLowerCase()
  if (key === 'h') play({ type: 'HIT' })
  else if (key === 's') play({ type: 'STAND' })
  else if (key === 'd' && game.value && canDouble(game.value)) play({ type: 'DOUBLE' })
  else return
  event.preventDefault()
}
watch(visible, isVis => {
  if (!isVis) sound.pause()
})
function onMotion() { systemReduced.value = media.matches }
function exportRaw() {
  if (!damaged.value) return
  const seen = new WeakSet<object>()
  const body = JSON.stringify(damaged.value.raw, (_key, value: unknown) => {
    if (typeof value === 'bigint') return value.toString()
    if (value instanceof Map || value instanceof Set) return [...value]
    if (value && typeof value === 'object') {
      if (seen.has(value)) return '[참조]'
      seen.add(value)
    }
    return value
  }, 2)
  const url = URL.createObjectURL(new Blob([body], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'anoko-gamble-save.json'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
async function resetGame() {
  if (!confirmReset.value) { confirmReset.value = true; return }
  if (await move('reset')) {
    clearScenes()
    pendingVaultBadge.value = false
    refillWager()
    openPane('table')
  }
}
onMounted(() => {
  window.addEventListener('keydown', keyDown)
  media.addEventListener('change', onMotion)
})
onBeforeUnmount(() => {
  clearScenes()
  window.removeEventListener('keydown', keyDown)
  media.removeEventListener('change', onMotion)
})
</script>

<template>
  <div class="blackjack" :class="{ reduced, inactive: !visible }" role="main" aria-labelledby="anoko-title">
    <header class="top">
      <h2 id="anoko-title">아노코 겜블</h2>
      <div class="top-right">
        <span v-if="game" class="wallet" aria-label="보유 칩">◈ {{ money(game.wallet) }}칩</span>
      </div>
      <nav aria-label="휴게실 메뉴">
        <button
          v-for="tab in navTabs"
          :key="tab.key"
          type="button"
          :aria-pressed="pane === tab.key"
          @click="openPane(tab.key)"
        >
          {{ tab.label }}
          <span v-if="tab.gameId && activeGame === tab.gameId" class="resume-pill">이어하기</span>
          <span v-if="tab.key === 'vault' && pendingVaultBadge" class="badge-dot" aria-hidden="true" title="새 등급 도달" />
        </button>
      </nav>
    </header>

    <div ref="scroll" class="scroll">
      <p v-if="readOnly" class="notice" role="status">다른 창에서 진행 중입니다. 이 창에서는 현재 상태를 볼 수 있습니다.</p>
      <p v-if="error" class="notice" role="alert">{{ error }}</p>
      <p v-if="notice" class="notice" role="status">{{ notice }}</p>
      <div v-if="damaged" class="settings">
        <button type="button" @click="exportRaw">손상된 원문 내보내기</button>
        <button type="button" :disabled="busy || readOnly" @click="resetGame">{{ confirmReset ? '게임 기록 삭제 확인' : '게임 초기화' }}</button>
        <p v-if="confirmReset">칩, 가상 자산, 진행 중인 판, 소품, 전적과 게임 설정을 모두 초기화합니다.</p>
      </div>
      <p v-if="!game && !error && !readOnly" role="status">저장된 게임을 불러오는 중입니다.</p>

      <template v-if="game">
        <!-- 〈모자만 툭〉 Cutscene Overlay Card (one-shot per roundId, silent) -->
        <section
          v-if="activeCutscene && activeCutscene.gameId === currentPaneGameId"
          class="cutscene-panel"
          role="status"
          aria-live="polite"
        >
          <AnokoHatDrop
            :key="activeCutscene.roundId"
            :round-id="activeCutscene.roundId"
            :outfit="activeCutscene.outfit"
            :banner-text="activeCutscene.bannerText"
            :reduced="reduced"
            :fast-forwarded="cutsceneFastForwarded"
            @done="cutsceneDone = true"
          />
          <div class="cutscene-bar">
            <span>
              <strong>{{ activeCutscene.victimName }}</strong>
              {{ activeCutscene.victimKind === 'player' ? ' · 칩 0원 파산' : ' · 테이블 탈락 (새 모브 입장)' }}
            </span>
            <div class="cutscene-actions">
              <button v-if="!cutsceneDone" type="button" class="primary" @click="skipActiveCutscene">결과 바로 보기</button>
              <button type="button" @click="dismissCutscene">장면 닫기</button>
            </div>
          </div>
        </section>

        <!-- Blackjack -->
        <template v-if="pane === 'table'">
          <div class="felt" :data-felt="equipment.table" :class="{ reduced }">
            <div class="texture" :style="tableStyle" aria-hidden="true" />
            <div class="dealer">
              <div class="dealer-art"><DealerPortrait :pose="pose" :reduced="reduced" :running="visible" :equipped="equipment" /></div>
              <p class="speech">{{ line }}</p>
            </div>
            <BlackjackTable :round="round ?? null" :back="equipment.cardBack ?? 'back_navy'" />
            <div class="bj-player-badge" :title="round?.playerName ?? game.mobWardrobe.playerName">
              <MobReaction :cue="playerReaction" :reduced="reduced" :running="visible">
                <MobAvatar
                  class="bj-mob"
                  :outfit="round?.playerOutfit ?? game.mobWardrobe.outfit"
                  :pose="round?.phase === 'SETTLED' ? (round.result === 'loss' ? 'bust' : 'win') : 'idle'"
                  :label="round?.playerName ?? game.mobWardrobe.playerName"
                  variant="player"
                />
              </MobReaction>
              <span>{{ round?.playerName ?? game.mobWardrobe.playerName }}</span>
            </div>
            <div v-if="equipment.desk" class="desk-item" :style="spriteStyle(equipment.desk)" role="img" aria-label="황금 머그" />
          </div>
          <div class="controls">
            <div v-if="!round && otherGameOnBlackjack" class="bet-section lock-banner" role="status">
              <div class="bet-copy">
                <strong>{{ otherGameLabelOnBlackjack }} 판이 진행 중입니다.</strong>
                <small>공용 칩 보호를 위해 진행 중인 판을 마친 뒤 블랙잭을 시작할 수 있습니다.</small>
              </div>
              <button type="button" class="primary" @click="jumpToGame(activeGame!)">{{ otherGameLabelOnBlackjack }} 이어하기</button>
            </div>
            <div v-else-if="!round" class="bet-section">
              <div class="bet-copy">
                <strong>베팅 <b>{{ money(wager) }}칩</b></strong>
                <small>최소 10 · 최대 {{ money(betCap) }} · {{ currentTier.name }} (총재산 {{ money(totalWealthValue) }}칩)</small>
              </div>
              <div class="actions">
                <button v-for="chip in chipButtons" :key="chip" type="button" class="chip"
                  :disabled="locked || !validBet(wager + chip, game.wallet, betCap)" @click="selectChip(chip)">+{{ money(chip) }}</button>
                <button type="button" :disabled="locked || maxAllowedBet < MIN_BET || wager === maxAllowedBet" @click="selectMaxBet">최대</button>
                <button type="button" :disabled="locked || (!steps.length && wager <= MIN_BET)" @click="undoChip">되돌리기</button>
                <button class="primary" type="button" :disabled="locked || !validBet(wager, game.wallet, betCap)"
                  @click="play({ type: 'START_ROUND', bet: wager })">게임 시작</button>
              </div>
            </div>
            <div v-else-if="round.phase === 'PLAYER_TURN'" class="bet-section">
              <div class="bet-copy"><strong>베팅 {{ money(round.totalBet) }}칩</strong><small>내 차례</small></div>
              <div class="actions">
                <button type="button" class="primary" :disabled="locked" @click="play({ type: 'HIT' })">히트 <small>한 장 받기 · H</small></button>
                <button type="button" :disabled="locked" @click="play({ type: 'STAND' })">스탠드 <small>멈추기 · S</small></button>
                <button type="button" :disabled="locked || !canDouble(game)" @click="play({ type: 'DOUBLE' })">더블 <small>두 배 + 한 장 · D</small></button>
              </div>
            </div>
            <p v-else-if="round.phase === 'DEALER_TURN'" role="status">딜러 카드를 확인합니다.</p>
            <div v-else-if="round.result" class="bet-section settled">
              <div class="bet-copy" role="status">
                <strong>{{ resultLabels[round.result] }}<template v-if="score(round.playerCards).total > 21"> · 버스트</template></strong>
                <small>순손익 {{ profit(net) }}칩 · 반환 {{ money(round.payout) }}칩</small>
              </div>
              <button type="button" class="primary" :disabled="locked" @click="play({ type: 'NEXT_ROUND' })">다음 판</button>
            </div>
            <BlackjackReview v-if="reviewableRound" :key="reviewableRound.id"
              :round="reviewableRound" :equipped="equipment" :reduced="reduced" :running="visible" />
            <button v-if="needsRefill" class="refill" type="button" :disabled="locked" @click="play({ type: 'REFILL' })">칩 보충 · 1,000칩</button>
            <div v-else-if="needsVaultLiquidation" class="vault-shortcut" role="status">
              <span>지갑 칩이 부족하지만 금고에 자산이 있습니다.</span>
              <button type="button" @click="openPane('vault')">금고 바로가기</button>
            </div>
            <details :open="game.stats.played === 0 && !round ? true : undefined">
              <summary>게임 규칙</summary>
              <p>21을 넘지 않고 딜러보다 높으면 이깁니다. A는 1 또는 11, J·Q·K는 10입니다. 딜러는 17부터 멈춥니다.</p>
              <p>승리 시 베팅의 2배, 첫 두 장 블랙잭은 2.5배, 무승부는 원금을 돌려받습니다. 칩과 자산은 게임 안에서만 씁니다.</p>
            </details>
          </div>
        </template>

        <!-- Seotda (2-Card & 3-Card) -->
        <template v-else-if="pane === 'seotda'">
          <SeotdaTable
            :game="game"
            :locked="locked"
            :read-only="readOnly"
            :equipped="equipment"
            :reduced="reduced"
            :running="visible"
            :active-game="activeGame"
            :bet-cap="betCap"
            :tier-name="currentTier.name"
            :total-wealth="totalWealthValue"
            @move="play"
            @jump="jumpToGame"
          />
          <button v-if="needsRefill" class="refill" type="button" :disabled="locked" @click="play({ type: 'REFILL' })">칩 보충 · 1,000칩</button>
          <div v-else-if="needsVaultLiquidation" class="vault-shortcut" role="status">
            <span>지갑 칩이 부족하지만 금고에 자산이 있습니다.</span>
            <button type="button" @click="openPane('vault')">금고 바로가기</button>
          </div>
        </template>

        <!-- 4-Player Texas Hold'em -->
        <template v-else-if="pane === 'holdem'">
          <HoldemTable
            :game="game"
            :locked="locked"
            :read-only="readOnly"
            :equipped="equipment"
            :reduced="reduced"
            :running="visible"
            :active-game="activeGame"
            :bet-cap="betCap"
            :tier-name="currentTier.name"
            :total-wealth="totalWealthValue"
            @move="play"
            @jump="jumpToGame"
          />
          <button v-if="needsRefill" class="refill" type="button" :disabled="locked" @click="play({ type: 'REFILL' })">칩 보충 · 1,000칩</button>
          <div v-else-if="needsVaultLiquidation" class="vault-shortcut" role="status">
            <span>지갑 칩이 부족하지만 금고에 자산이 있습니다.</span>
            <button type="button" @click="openPane('vault')">금고 바로가기</button>
          </div>
        </template>

        <!-- 5-Card Poker -->
        <template v-else-if="pane === 'poker'">
          <PokerTable
            :game="game"
            :locked="locked"
            :equipped="equipment"
            :reduced="reduced"
            :running="visible"
            :active-game="activeGame"
            :bet-cap="betCap"
            :tier-name="currentTier.name"
            :total-wealth="totalWealthValue"
            @move="play"
            @jump="jumpToGame"
          />
          <button v-if="needsRefill" class="refill" type="button" :disabled="locked" @click="play({ type: 'REFILL' })">칩 보충 · 1,000칩</button>
          <div v-else-if="needsVaultLiquidation" class="vault-shortcut" role="status">
            <span>지갑 칩이 부족하지만 금고에 자산이 있습니다.</span>
            <button type="button" @click="openPane('vault')">금고 바로가기</button>
          </div>
        </template>

        <!-- My Mob Studio -->
        <template v-else-if="pane === 'mob'">
          <MobStudio :game="game" :locked="locked" @move="play" />
        </template>

        <!-- Shop -->
        <template v-else-if="pane === 'shop'">
          <BlackjackShop :game="game" :locked="locked" :equipped="equipment" :reduced="reduced" :running="visible"
            :active-scene="shopScene" :purchase-note="purchaseNote"
            @buy="shop('BUY', $event)" @equip="shop('EQUIP', $event)" @trade="assetTrade" @mob-move="play" @open-mob="openPane('mob')" @scene-done="advanceShopScene" />
        </template>

        <!-- Vault -->
        <template v-else-if="pane === 'vault'">
          <BlackjackVault :game="game" :locked="locked" :equipped="equipment" :reduced="reduced" :running="visible"
            :vault-scene="vaultScene"
            @trade="assetTrade" @open-shop="openPane('shop')" @scene-done="finishVaultScene" />
        </template>

        <!-- History -->
        <section v-else-if="pane === 'history'" class="history" aria-label="휴게실 전적">
          <div class="history-tabs" role="tablist" aria-label="게임별 기록">
            <button type="button" :aria-pressed="historyGame === 'blackjack'" @click="historyGame = 'blackjack'">블랙잭</button>
            <button type="button" :aria-pressed="historyGame === 'seotda'" @click="historyGame = 'seotda'">섯다</button>
            <button type="button" :aria-pressed="historyGame === 'holdem'" @click="historyGame = 'holdem'">홀덤</button>
            <button type="button" :aria-pressed="historyGame === 'poker'" @click="historyGame = 'poker'">5장 포커</button>
          </div>

          <template v-if="historyGame === 'blackjack'">
            <dl>
              <div><dt>총 판수</dt><dd>{{ money(game.stats.played) }}</dd></div>
              <div><dt>승 / 무 / 패</dt><dd>{{ game.stats.wins }} / {{ game.stats.pushes }} / {{ game.stats.losses }}</dd></div>
              <div><dt>블랙잭</dt><dd>{{ game.stats.blackjacks }}</dd></div>
              <div><dt>최고 연승</dt><dd>{{ game.stats.bestStreak }}</dd></div>
              <div><dt>최고 잔액</dt><dd>{{ money(game.stats.peakWallet) }}칩</dd></div>
              <div><dt>총재산</dt><dd>{{ money(totalWealthValue) }}칩</dd></div>
              <div><dt>칩 보충</dt><dd>{{ game.refillCount }}회</dd></div>
            </dl>
            <h3>블랙잭 최근 정산</h3>
            <p v-if="!game.recentRounds.length">아직 끝낸 판이 없습니다.</p>
            <ul v-else>
              <li v-for="entry in [...game.recentRounds].reverse()" :key="entry.id">
                <span>{{ resultLabels[entry.result!] }}</span><span>베팅 {{ money(entry.totalBet) }}</span>
                <strong>{{ profit(entry.payout - entry.totalBet) }}칩</strong>
              </li>
            </ul>
          </template>

          <template v-else-if="historyGame === 'seotda'">
            <dl>
              <div><dt>총 판수</dt><dd>{{ money(game.seotda.stats.played) }}</dd></div>
              <div><dt>승 / 분할 / 패</dt><dd>{{ game.seotda.stats.wins }} / {{ game.seotda.stats.splits }} / {{ game.seotda.stats.losses }}</dd></div>
              <div><dt>다이</dt><dd>{{ game.seotda.stats.folds }}</dd></div>
              <div><dt>누적 재경기</dt><dd>{{ game.seotda.stats.rematches }}</dd></div>
              <div><dt>총재산</dt><dd>{{ money(totalWealthValue) }}칩</dd></div>
            </dl>
            <h3>섯다 최근 정산</h3>
            <p v-if="!game.seotda.recentRounds.length">아직 끝낸 판이 없습니다.</p>
            <ul v-else>
              <li v-for="entry in [...game.seotda.recentRounds].reverse()" :key="entry.id">
                <span>{{ entry.mode === '3card' ? '3장' : '2장' }} · {{ seotdaReasonLabels[entry.reason] }}<template v-if="entry.rematchCount"> · 재경기 {{ entry.rematchCount }}</template></span>
                <span>팟 {{ money(entry.pot) }} · 투입 {{ money(entry.playerCommitted) }}</span>
                <strong>{{ profit(entry.playerNet) }}칩</strong>
              </li>
            </ul>
          </template>

          <template v-else-if="historyGame === 'holdem'">
            <dl>
              <div><dt>총 판수</dt><dd>{{ money(game.holdem.stats.played) }}</dd></div>
              <div><dt>승 / 분할 / 패</dt><dd>{{ game.holdem.stats.wins }} / {{ game.holdem.stats.splits }} / {{ game.holdem.stats.losses }}</dd></div>
              <div><dt>다이</dt><dd>{{ game.holdem.stats.folds }}</dd></div>
              <div><dt>최고 획득 팟</dt><dd>{{ money(game.holdem.stats.bestPot) }}칩</dd></div>
              <div><dt>총재산</dt><dd>{{ money(totalWealthValue) }}칩</dd></div>
            </dl>
            <h3>홀덤 최근 정산</h3>
            <p v-if="!game.holdem.recentRounds.length">아직 끝낸 판이 없습니다.</p>
            <ul v-else>
              <li v-for="entry in [...game.holdem.recentRounds].reverse()" :key="entry.id">
                <span>{{ entry.winningHand ?? '단독 생존' }}</span>
                <span>팟 {{ money(entry.pot) }} · 투입 {{ money(entry.playerCommitted) }}</span>
                <strong>{{ profit(entry.playerNet) }}칩</strong>
              </li>
            </ul>
          </template>

          <template v-else>
            <dl>
              <div><dt>총 판수</dt><dd>{{ money(game.poker.stats.played) }}</dd></div>
              <div><dt>승 / 본전 / 패</dt><dd>{{ game.poker.stats.wins }} / {{ game.poker.stats.pushes }} / {{ game.poker.stats.losses }}</dd></div>
              <div><dt>로열 플러시</dt><dd>{{ game.poker.stats.royalFlushes }}</dd></div>
              <div><dt>최고 반환</dt><dd>{{ money(game.poker.stats.bestPayout) }}칩</dd></div>
              <div><dt>총재산</dt><dd>{{ money(totalWealthValue) }}칩</dd></div>
            </dl>
            <h3>5장 포커 최근 정산</h3>
            <p v-if="!game.poker.recentRounds.length">아직 끝낸 판이 없습니다.</p>
            <ul v-else>
              <li v-for="entry in [...game.poker.recentRounds].reverse()" :key="entry.id">
                <span>{{ entry.handName }} (×{{ entry.multiplier }})</span>
                <span>베팅 {{ money(entry.bet) }} · 반환 {{ money(entry.payout) }}</span>
                <strong>{{ profit(entry.net) }}칩</strong>
              </li>
            </ul>
          </template>
        </section>

        <!-- Settings -->
        <section v-else class="settings" aria-label="게임 설정">
          <label><input type="checkbox" :checked="game.preferences.sound" :disabled="locked"
            @change="preference('sound', ($event.target as HTMLInputElement).checked)"> 효과음</label>
          <label>효과음 음량 <input type="range" min="0" max="1" step=".05" :value="game.preferences.volume"
            :disabled="locked || !game.preferences.sound" @change="preference('volume', ($event.target as HTMLInputElement).valueAsNumber)"></label>
          <label><input type="checkbox" :checked="game.preferences.reducedMotion" :disabled="locked"
            @change="preference('reducedMotion', ($event.target as HTMLInputElement).checked)"> 동작 줄이기</label>
          <p v-if="systemReduced">운영체제의 동작 줄이기 설정이 적용되어 있습니다.</p>

          <div class="ai-box">
            <strong>아노코·모브 적응형 AI 학습 현황</strong>
            <p>{{ aiSummary }}</p>
            <small>
              참여율 {{ Math.round(game.aiMemory.player.vpip * 100) }}% ·
              공격성 {{ Math.round(game.aiMemory.player.aggression * 100) }}% ·
              블러프 감지 {{ Math.round(game.aiMemory.player.bluffRate * 100) }}% ·
              다이율 {{ Math.round(game.aiMemory.player.foldToBet * 100) }}%
            </small>
            <button type="button" :disabled="locked || game.aiMemory.player.hands === 0" @click="play({ type: 'RESET_AI_MEMORY' })">
              AI 학습 기록 초기화
            </button>
          </div>

          <p>게임은 현재 브라우저에 자동 저장됩니다. 이어 하려면 같은 프로필에서 같은 파일을 여세요.</p>
          <button type="button" :disabled="locked" @click="resetGame">{{ confirmReset ? '게임 기록 삭제 확인' : '게임 초기화' }}</button>
          <div v-if="confirmReset">
            <p>칩, 가상 자산, 진행 중인 판, 소품, AI 학습 기록, 전적과 게임 설정을 모두 초기화합니다.</p>
            <button type="button" @click="confirmReset = false">취소</button>
          </div>
        </section>
      </template>
    </div>
  </div>
</template>

<style scoped>
:global(html), :global(body), :global(#app) { margin:0; padding:0; width:100%; height:100%; background:#172322; overflow:hidden; }
.blackjack { --ink:#f5f1dc; --muted:#c4d3c9; --gold:#f2cc76;
  box-sizing:border-box; width:100%; height:100dvh; display:flex; flex-direction:column;
  padding:0; border:0; background:#172322; color:var(--ink);
  font:0.94rem/1.4 system-ui,sans-serif; overflow:hidden; }
.top { padding:12px 16px 9px; display:grid; grid-template-columns:1fr auto; align-items:center; gap:8px 12px; border-bottom:1px solid #ffffff25; }
.top h2 { margin:0; font-size:clamp(1rem,3vw,1.45rem); letter-spacing:-.04em; line-height:1.15; }
.top-right { display:flex; align-items:center; gap:6px; flex-wrap:wrap; justify-content:flex-end; }
.size-group { display:inline-flex; gap:3px; }
.size-btn { padding:3px 7px !important; min-height:28px !important; font-size:.73rem !important; }
.size-btn[aria-pressed="true"] { border-color:var(--gold) !important; color:#fff0c4 !important; background:#344943 !important; }
.wallet { padding:4px 8px; background:#111b1b; color:var(--gold); border:1px solid #c29c5a6b; border-radius:16px; font-size:.83rem; font-weight:700; white-space:nowrap; font-variant-numeric:tabular-nums; }
.top nav { grid-column:1/-1; display:flex; flex-wrap:wrap; gap:5px; }
.top nav button { position:relative; display:inline-flex; align-items:center; gap:5px; }
.resume-pill {
  padding:1px 6px;
  border-radius:9px;
  font-size:.69rem;
  font-weight:800;
  background:#1c3d32;
  color:#8ff0b9;
  border:1px solid #6bd69a80;
}
nav button[aria-pressed="true"] .resume-pill {
  background:#223026;
  color:#ffe69b;
  border-color:#223026;
}
.badge-dot { display:inline-block; width:7px; height:7px; border-radius:50%; background:#ffcf66; vertical-align:middle; }
.scroll { padding:12px 16px 15px; overflow:auto; overscroll-behavior:contain; }
.blackjack :deep(button) { border:1px solid #788b7f; border-radius:7px; padding:7px 11px; background:#283736; color:var(--ink); font:inherit; font-size:.84rem; font-weight:650; min-height:34px; cursor:pointer; }
.blackjack :deep(button:hover:not(:disabled)) { border-color:#fff0bc; background:#364b46; }
.blackjack :deep(button:disabled) { opacity:.52; cursor:default; }
.blackjack :deep(:focus-visible) { outline:2px solid #ffe197; outline-offset:2px; }
.blackjack :deep(.primary), .blackjack nav button[aria-pressed="true"], .history-tabs button[aria-pressed="true"] { background:var(--gold); border-color:#f1d691; color:#20271d; }
.blackjack :deep(.primary:hover:not(:disabled)), .blackjack nav button[aria-pressed="true"]:hover, .history-tabs button[aria-pressed="true"]:hover { background:#ffe2a1; }
.felt { isolation:isolate; position:relative; display:grid; grid-template-columns:0.68fr 1.45fr; align-items:center; min-width:0; gap:14px; padding:12px 18px 14px 12px; min-height:248px; background:#0c2e28; border:1px solid #a58c54; overflow:hidden; border-radius:12px; }
.texture { position:absolute; inset:0; z-index:-1; background-size:cover; background-position:50% 55%; }
.texture::after { content:''; position:absolute; inset:0; background:linear-gradient(90deg,#0b211d15,#091c18b0); }
.felt[data-felt="felt_wine"] .texture { filter:hue-rotate(219deg) saturate(.8); }
.felt[data-felt="felt_midnight"] .texture { filter:hue-rotate(95deg) saturate(.62); }
.dealer { display:grid; justify-items:center; align-self:center; min-width:0; }
.dealer-art { width:100%; height:clamp(112px,24vh,192px); }
.speech { margin:0; padding:4px 9px; min-height:1.35em; width:fit-content; border-radius:10px; font-size:.82rem; text-align:center; color:#fff0c4; background:#142a26e8; }
.desk-item { position:absolute; bottom:12%; left:35%; width:35px; background-repeat:no-repeat; pointer-events:none; }
.bj-player-badge {
  position:absolute; right:12px; bottom:10px;
  display:inline-flex; align-items:center; gap:6px;
  padding:3px 9px 3px 4px; border-radius:10px;
  background:#102521de; border:1px solid #f2cc7655;
  font-size:.76rem; font-weight:700; color:#f6e7bb;
}
.bj-mob { width:36px !important; height:36px !important; border-radius:8px !important; }
.cutscene-panel {
  display:grid; gap:8px; margin-bottom:10px; padding:10px;
  border-radius:12px; background:#231b19; border:2px solid #e0a76b;
  box-shadow:0 8px 24px #0007;
}
.cutscene-bar {
  display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px;
  font-size:.84rem; color:#ffe7c2;
}
.cutscene-bar strong { color:#ffd37a; }
.cutscene-actions { display:flex; gap:6px; }
.controls { margin-top:10px; }
.bet-section { display:flex; align-items:center; flex-wrap:wrap; justify-content:space-between; gap:8px 12px; border:1px solid #ffffff28; border-radius:9px; padding:9px 11px; background:#202d2b; }
.lock-banner { border-color:#c29c5a88; }
.bet-copy { display:grid; gap:1px; }
.bet-copy b,.settled strong { color:var(--gold); }
.bet-copy small,.actions small,details,.settings p,.ai-box small { color:var(--muted); }
.actions { display:flex; flex-wrap:wrap; gap:6px; }
.actions small { display:block; font-size:.7rem; }
.actions .primary small { color:#25372c; }
.actions .chip { border-style:dashed; }
.refill { margin-top:8px; }
.vault-shortcut { margin-top:8px; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px; padding:8px 10px; border-radius:8px; background:#222f2c; border:1px solid #c29c5a6b; font-size:.84rem; color:#ffe5ad; }
details { font-size:.8rem; margin-top:9px; }
details summary { width:fit-content; cursor:pointer; }
details p { margin:4px 0 0; }
.notice { padding:7px 10px; border:1px solid #b39256; border-radius:7px; color:#ffe0a5; margin:0 0 8px; }
.settings { display:grid; justify-items:start; gap:10px; }
.settings p { margin:0; }
.settings label { display:flex; align-items:center; gap:8px; }
.ai-box {
  display:grid;
  justify-items:start;
  gap:5px;
  padding:10px 12px;
  border-radius:9px;
  background:#1c2b29;
  border:1px solid #ffffff24;
  width:min(100%, 480px);
}
.ai-box strong { color:var(--gold); }
.history-tabs { display:flex; flex-wrap:wrap; gap:5px; margin-bottom:10px; }
.history dl { display:grid; grid-template-columns:repeat(auto-fit,minmax(105px,1fr)); gap:5px; margin:0; }
.history dl div,.history li { background:#202d2b; padding:8px; border-radius:6px; }
.history dd { margin:0; color:var(--gold); font-weight:bold; }
.history dt { font-size:.8rem; color:var(--muted); }
.history h3 { font-size:1rem; }
.history ul { list-style:none; padding:0; display:grid; gap:4px; }
.history li { display:grid; grid-template-columns:1fr 1fr auto; gap:8px; font-size:.83rem; }
.blackjack.reduced :deep(.card), .blackjack.reduced :deep(.hwatu), .blackjack.reduced :deep(.pcard) { animation:none; }
.blackjack.inactive :deep(.card), .blackjack.inactive :deep(.hwatu), .blackjack.inactive :deep(.pcard) { animation-play-state:paused; }
@media(max-width:520px) {
  .top { padding-inline:9px; column-gap:5px; }
  .scroll { padding-inline:8px; }
  .felt { grid-template-columns:1fr; min-height:0; gap:6px; padding:12px 10px 10px; }
  .dealer-art { height:98px; }
  .desk-item { left:auto; right:8%; top:72px; bottom:auto; width:26px; }
  .wallet { font-size:.75rem; }
}
@media print { .blackjack { display:none!important; } .blackjack::backdrop { display:none!important; } }
</style>
