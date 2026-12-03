<script setup lang="ts">
import { computed, ref } from 'vue'
import DealerPortrait from './DealerPortrait.vue'
import { assetIcons } from './blackjackArt'
import type { Equipped } from './blackjackCatalog'
import { SCENE_LINES } from './blackjackEffects'
import { canShop, gameBetCap, gameTotalWealth, type Game, type Move } from './blackjackEngine'
import {
  barValuation,
  bondRedemptionValue,
  bondRemainingRounds,
  bondsValuation,
  coinValuation,
  isBondMatured,
  nextTierForWealth,
  tierForWealth,
  WEALTH_CONFIG,
  type AssetTrade,
} from './blackjackWealth'

const props = defineProps<{
  game: Game
  locked: boolean
  equipped: Equipped
  reduced: boolean
  running: boolean
  vaultScene: { key: string; tierName: string } | null
}>()

const emit = defineEmits<{
  trade: [Move]
  openShop: []
  sceneDone: []
}>()

const confirmEarlyId = ref<string | null>(null)
const shopOpen = computed(() => canShop(props.game))
const wealthTotal = computed(() => gameTotalWealth(props.game))
const tier = computed(() => tierForWealth(wealthTotal.value))
const nextTier = computed(() => nextTierForWealth(wealthTotal.value))
const betCap = computed(() => gameBetCap(props.game))
const coinsVal = computed(() => coinValuation(props.game.wealth.goldCoins))
const barsVal = computed(() => barValuation(props.game.wealth.goldBars))
const bondsVal = computed(() => bondsValuation(props.game.wealth.bonds, props.game.settledRounds))
const coinIcon = computed(() =>
  props.game.wealth.goldCoins >= WEALTH_CONFIG.coinsPerGoldBar ? assetIcons.goldCoinStack : assetIcons.goldCoin)

const money = (n: number) => n.toLocaleString('ko-KR')
const signed = (n: number) => (n > 0 ? '+' : '') + money(n)

function trade(move: Move) {
  confirmEarlyId.value = null
  emit('trade', move)
}

function requestRedeem(bondId: string, matured: boolean) {
  if (matured) {
    trade({ type: 'REDEEM_BOND', bondId })
    return
  }
  confirmEarlyId.value = confirmEarlyId.value === bondId ? null : bondId
}

function tradeLabel(t: AssetTrade): string {
  switch (t.kind) {
    case 'BUY_COIN': return `금화 ${t.qty}개 구매`
    case 'SELL_COIN': return `금화 ${t.qty}개 판매`
    case 'EXCHANGE_BAR': return `금괴 ${t.qty}개 교환`
    case 'EXCHANGE_COIN': return `금화 ${t.coinDelta}개 교환`
    case 'BUY_BOND': return `채권 ${t.qty}장 매입`
    case 'REDEEM_BOND': return t.early ? '채권 조기 상환' : '채권 만기 상환'
  }
}

function tradeDelta(t: AssetTrade): string {
  const parts: string[] = []
  if (t.chipDelta) parts.push(`${signed(t.chipDelta)}칩`)
  if (t.coinDelta) parts.push(`${signed(t.coinDelta)}금화`)
  if (t.barDelta) parts.push(`${signed(t.barDelta)}금괴`)
  if (t.kind === 'BUY_BOND') parts.push(`+${t.qty}채권`)
  if (t.kind === 'REDEEM_BOND') parts.push('-1채권')
  return parts.join(' · ')
}
</script>

<template>
  <section class="vault" aria-label="금고">
    <div v-if="vaultScene" class="vault-scene" role="status">
      <div class="vault-portrait">
        <DealerPortrait pose="scene_vault_tier" :play-key="vaultScene.key"
          :reduced="reduced" :running="running" :equipped="equipped" @done="emit('sceneDone')" />
      </div>
      <div class="vault-scene-copy">
        <span class="scene-bubble">{{ SCENE_LINES.scene_vault_tier }}</span>
        <strong>{{ vaultScene.tierName }} 등급 최초 도달</strong>
        <small>첫 베팅 상한 {{ money(betCap) }}칩</small>
      </div>
    </div>

    <div class="vault-summary">
      <div class="tier-head">
        <img :src="assetIcons.vault" alt="금고" class="vault-icon" />
        <div>
          <span class="tier-badge">{{ tier.name }}</span>
          <strong class="total-wealth">총재산 {{ money(wealthTotal) }}칩</strong>
          <small>현재 첫 베팅 상한 {{ money(betCap) }}칩 · 소품 평가 제외</small>
          <small v-if="nextTier">다음 등급({{ nextTier.tier.name }} · 상한 {{ money(nextTier.tier.maxBet) }}칩)까지 {{ money(nextTier.remaining) }}칩</small>
          <small v-else>최고 재산 등급에 도달했습니다.</small>
        </div>
      </div>
      <button type="button" @click="emit('openShop')">상점에서 거래</button>
    </div>

    <p v-if="!shopOpen" class="vault-note">판 진행 중에는 자산 조회만 가능합니다.</p>

    <div class="holdings" aria-label="보유 자산 현황">
      <article class="holding-row">
        <div class="holding-info">
          <strong>지갑 칩</strong>
          <small>베팅·구매에 바로 사용</small>
        </div>
        <strong class="holding-value">{{ money(game.wallet) }}칩</strong>
      </article>

      <article class="holding-row">
        <div class="holding-left">
          <img :src="coinIcon" alt="금화" class="item-icon" />
          <div class="holding-info">
            <strong>금화 {{ money(game.wealth.goldCoins) }}개</strong>
            <small>평가액 {{ money(coinsVal) }}칩 (개당 {{ money(WEALTH_CONFIG.goldCoinPrice) }}칩)</small>
          </div>
        </div>
        <div class="holding-actions">
          <button v-if="game.wealth.goldCoins > 0" type="button" :disabled="locked || !shopOpen"
            @click="trade({ type: 'SELL_COIN', qty: 1 })">
            1개 판매 (+{{ money(WEALTH_CONFIG.goldCoinPrice) }}칩)
          </button>
          <button v-if="game.wealth.goldCoins > 1" type="button" :disabled="locked || !shopOpen"
            @click="trade({ type: 'SELL_COIN', qty: game.wealth.goldCoins })">
            전량 판매 (+{{ money(coinsVal) }}칩)
          </button>
        </div>
      </article>

      <article class="holding-row">
        <div class="holding-left">
          <img :src="assetIcons.goldBar" alt="금괴" class="item-icon" />
          <div class="holding-info">
            <strong>금괴 {{ money(game.wealth.goldBars) }}개</strong>
            <small>평가액 {{ money(barsVal) }}칩 (금화 교환 후 칩 회수)</small>
          </div>
        </div>
        <div class="holding-actions">
          <button v-if="game.wealth.goldBars > 0" type="button" :disabled="locked || !shopOpen"
            @click="trade({ type: 'EXCHANGE_COIN', qty: 1 })">
            금화 {{ WEALTH_CONFIG.coinsPerGoldBar }}개 교환
          </button>
        </div>
      </article>

      <article class="holding-row bond-holding">
        <div class="holding-top">
          <div class="holding-left">
            <img :src="assetIcons.bond" alt="채권" class="item-icon" />
            <div class="holding-info">
              <strong>채권 {{ game.wealth.bonds.length }}장</strong>
              <small>현재 상환 평가액 {{ money(bondsVal) }}칩 · 누적 정산 {{ money(game.settledRounds) }}판</small>
            </div>
          </div>
        </div>
        <ul v-if="game.wealth.bonds.length" class="bond-list" aria-label="금고 채권 목록">
          <li v-for="(bond, idx) in game.wealth.bonds" :key="bond.id">
            <div class="bond-line">
              <div>
                <strong>채권 #{{ idx + 1 }}</strong>
                <small v-if="isBondMatured(bond, game.settledRounds)" class="matured">
                  만기 도달 · 상환액 {{ money(bondRedemptionValue(bond, game.settledRounds)) }}칩
                </small>
                <small v-else>
                  만기까지 {{ bondRemainingRounds(bond, game.settledRounds) }}판 · 원금 {{ money(bond.principal) }}칩
                </small>
              </div>
              <button type="button" :disabled="locked || !shopOpen"
                @click="requestRedeem(bond.id, isBondMatured(bond, game.settledRounds))">
                {{ isBondMatured(bond, game.settledRounds)
                  ? `만기 상환 (+${money(bond.principal + bond.interest)}칩)`
                  : '조기 상환' }}
              </button>
            </div>
            <div v-if="confirmEarlyId === bond.id && !isBondMatured(bond, game.settledRounds)" class="early-confirm" role="status">
              <p>조기 상환 시 받을 원금 <strong>{{ money(bond.principal) }}칩</strong>, 포기하는 이자 <strong>{{ money(bond.interest) }}칩</strong>입니다.</p>
              <div class="early-actions">
                <button type="button" :disabled="locked || !shopOpen"
                  @click="trade({ type: 'REDEEM_BOND', bondId: bond.id })">
                  조기 상환 확인 (+{{ money(bond.principal) }}칩)
                </button>
                <button type="button" @click="confirmEarlyId = null">취소</button>
              </div>
            </div>
          </li>
        </ul>
      </article>
    </div>

    <div class="tier-table" aria-label="재산 등급별 첫 베팅 상한">
      <h3>등급별 첫 베팅 상한</h3>
      <ul>
        <li v-for="t in WEALTH_CONFIG.tiers" :key="t.id" :class="{ active: t.id === tier.id }">
          <span>{{ t.name }}</span>
          <small>{{ money(t.minWealth) }}칩 이상</small>
          <strong>상한 {{ money(t.maxBet) }}칩</strong>
        </li>
      </ul>
    </div>

    <div v-if="game.wealth.recentTrades.length" class="trade-log">
      <h3>최근 자산 거래</h3>
      <ul>
        <li v-for="entry in [...game.wealth.recentTrades].reverse().slice(0, 12)" :key="entry.id">
          <span class="trade-kind"><img :src="assetIcons.stamp" alt="" class="mini-stamp" /> {{ tradeLabel(entry) }}</span>
          <strong>{{ tradeDelta(entry) }}</strong>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.vault { display:grid; gap:12px; }
.vault h3 { margin:0 0 6px; font-size:.94rem; color:#f2cc76; }
.vault-scene { display:flex; align-items:center; gap:12px; padding:10px 12px; border-radius:10px; background:#132a27; border:1px solid #f2cc7690; }
.vault-portrait { width:96px; height:96px; flex:none; }
.vault-scene-copy { display:grid; gap:4px; }
.scene-bubble { display:inline-block; width:fit-content; padding:3px 10px; border-radius:10px; background:#0d1e1c; color:#fff0c4; font-weight:700; font-size:.88rem; }
.vault-scene-copy strong { color:#f2cc76; }
.vault-scene-copy small { color:#c4d3c9; }
.vault-summary { display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; padding:12px; border-radius:10px; background:#1c2d2b; border:1px solid #c29c5a6b; }
.tier-head { display:flex; align-items:center; gap:12px; }
.tier-head > div { display:grid; gap:2px; }
.vault-icon { width:52px; height:52px; object-fit:contain; flex:none; }
.tier-badge { display:inline-block; width:fit-content; padding:2px 8px; border-radius:10px; background:#f2cc7626; color:#f2cc76; font-size:.76rem; font-weight:700; }
.total-wealth { font-size:1.1rem; color:#fff4d0; font-variant-numeric:tabular-nums; }
.tier-head small,.vault-note { margin:0; color:#c4d3c9; font-size:.8rem; }
.holdings { display:grid; gap:8px; }
.holding-row { display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; padding:10px 12px; border-radius:9px; background:#202d2b; border:1px solid #ffffff24; }
.holding-row.bond-holding { display:grid; }
.holding-top { display:flex; justify-content:space-between; align-items:center; gap:8px; }
.holding-left { display:flex; align-items:center; gap:10px; }
.item-icon { width:38px; height:38px; object-fit:contain; flex:none; }
.holding-info { display:grid; gap:2px; }
.holding-info small { color:#c4d3c9; font-size:.79rem; }
.holding-value { color:#f2cc76; font-variant-numeric:tabular-nums; }
.holding-actions { display:flex; flex-wrap:wrap; gap:6px; }
.bond-list { list-style:none; margin:4px 0 0; padding:0; display:grid; gap:6px; }
.bond-list li { display:grid; gap:6px; padding:8px 10px; border-radius:8px; background:#172322; border:1px solid #ffffff1c; }
.bond-line { display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; }
.bond-line > div { display:grid; gap:2px; }
.bond-line small { color:#c4d3c9; font-size:.78rem; }
.bond-line small.matured { color:#f2cc76; font-weight:650; }
.early-confirm { padding:8px; border-radius:7px; background:#26231c; border:1px solid #d4a65380; display:grid; gap:6px; font-size:.82rem; }
.early-confirm p { margin:0; color:#f8e6bd; }
.early-actions { display:flex; flex-wrap:wrap; gap:6px; }
.tier-table ul { list-style:none; margin:0; padding:0; display:grid; grid-template-columns:repeat(auto-fit,minmax(140px,1fr)); gap:6px; }
.tier-table li { display:grid; gap:2px; padding:8px 10px; border-radius:8px; background:#1b2625; border:1px solid #ffffff1f; font-size:.82rem; }
.tier-table li.active { border-color:#f2cc76; background:#243330; }
.tier-table li small { color:#c4d3c9; font-size:.75rem; }
.tier-table li strong { color:#f2cc76; }
.trade-log ul { list-style:none; margin:0; padding:0; display:grid; gap:4px; }
.trade-log li { display:flex; justify-content:space-between; align-items:center; gap:8px; padding:7px 10px; border-radius:7px; background:#202d2b; font-size:.82rem; }
.trade-kind { display:flex; align-items:center; gap:6px; }
.mini-stamp { width:16px; height:16px; object-fit:contain; }
.trade-log strong { color:#f2cc76; font-variant-numeric:tabular-nums; }
</style>
