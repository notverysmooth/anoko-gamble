<script setup lang="ts">
import { computed, ref } from 'vue'
import DealerPortrait from './DealerPortrait.vue'
import MobAvatar from '../mob/MobAvatar.vue'
import FrameScene from '../scenes/FrameScene.vue'
import { mobItemIds } from '../mob/mobWardrobe'
import { assetIcons, spriteStyle, tableArt } from './blackjackArt'
import { catalog, items, type Equipped, type Item } from './blackjackCatalog'
import { SCENE_LINES, type ScenePose } from './blackjackEffects'
import { canShop, type Game, type Move } from './blackjackEngine'
import { bondRedemptionValue, bondRemainingRounds, isBondMatured, WEALTH_CONFIG } from './blackjackWealth'

const props = defineProps<{
  game: Game
  locked: boolean
  equipped: Equipped
  reduced: boolean
  running: boolean
  activeScene: { pose: ScenePose; key: string; detail: string } | null
  purchaseNote: string
}>()

const emit = defineEmits<{
  buy: [Item]
  equip: [Item]
  trade: [Move]
  mobMove: [Move]
  openMob: []
  sceneDone: []
}>()

const confirmEarlyId = ref<string | null>(null)
const shopOpen = computed(() => canShop(props.game))
const coinPrice = WEALTH_CONFIG.goldCoinPrice
const coinsPerBar = WEALTH_CONFIG.coinsPerGoldBar
const bondPrice = WEALTH_CONFIG.bondPrincipal
const bondRounds = WEALTH_CONFIG.bondMaturityRounds
const bondInterest = WEALTH_CONFIG.bondMaturityInterest
const money = (n: number) => n.toLocaleString('ko-KR')

const coinIcon = computed(() =>
  props.game.wealth.goldCoins >= coinsPerBar ? assetIcons.goldCoinStack : assetIcons.goldCoin)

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
</script>

<template>
  <section class="shop" aria-label="상점">
    <p v-if="!shopOpen" class="shop-note">현재 판이 끝나면 거래하거나 장착할 수 있습니다.</p>

    <div v-if="activeScene" class="scene-banner" role="status">
      <FrameScene v-if="activeScene.pose === 'scene_gold_bar_drop'" :key="activeScene.key"
        class="gold-bar-scene" scene="ANOKO_GOLD_BAR" label="금괴를 내려놓는 아노코"
        :reduced="reduced" :running="running" @done="emit('sceneDone')" />
      <div v-else class="scene-portrait">
        <DealerPortrait :pose="activeScene.pose" :play-key="activeScene.key"
          :reduced="reduced" :running="running" :equipped="equipped" @done="emit('sceneDone')" />
      </div>
      <div class="scene-copy">
        <span class="scene-bubble">{{ SCENE_LINES[activeScene.pose] }}</span>
        <p class="scene-detail">
          <img :src="assetIcons.stamp" alt="" class="inline-icon" />
          {{ activeScene.detail }}
        </p>
      </div>
    </div>
    <div v-else-if="purchaseNote" class="purchase-note" role="status">
      <div class="shop-portrait">
        <DealerPortrait pose="dealer_ready" :reduced="reduced" :running="running" :equipped="equipped" />
      </div>
      <span class="scene-bubble">{{ purchaseNote }}</span>
    </div>

    <section class="asset-shop" aria-label="가상 자산 상점">
      <h3>가상 자산 거래</h3>
      <div class="asset-grid">
        <article class="asset-card">
          <div class="asset-head">
            <img :src="coinIcon" alt="금화" class="asset-icon" />
            <div>
              <strong>금화</strong>
              <small>1개 = {{ money(coinPrice) }}칩 · 보유 {{ money(game.wealth.goldCoins) }}개</small>
              <small>지갑 {{ money(game.wallet) }}칩</small>
            </div>
          </div>
          <div class="trade-group">
            <button v-for="qty in [1, 5, 10]" :key="'bc-' + qty" type="button"
              :disabled="locked || !shopOpen || game.wallet < qty * coinPrice"
              @click="trade({ type: 'BUY_COIN', qty })">
              금화 {{ qty }}개 구매
              <small>-{{ money(qty * coinPrice) }}칩 · +{{ qty }}금화</small>
            </button>
          </div>
          <div class="trade-group">
            <button v-for="qty in [1, 5, 10]" :key="'sc-' + qty" type="button"
              :disabled="locked || !shopOpen || game.wealth.goldCoins < qty"
              @click="trade({ type: 'SELL_COIN', qty })">
              금화 {{ qty }}개 판매
              <small>+{{ money(qty * coinPrice) }}칩 · -{{ qty }}금화</small>
            </button>
          </div>
        </article>

        <article class="asset-card">
          <div class="asset-head">
            <img :src="assetIcons.goldBar" alt="금괴" class="asset-icon" />
            <div>
              <strong>금괴</strong>
              <small>1개 = 금화 {{ coinsPerBar }}개 ({{ money(coinsPerBar * coinPrice) }}칩)</small>
              <small>보유 금괴 {{ money(game.wealth.goldBars) }}개 · 금화 {{ money(game.wealth.goldCoins) }}개</small>
            </div>
          </div>
          <div class="trade-group">
            <button type="button"
              :disabled="locked || !shopOpen || game.wealth.goldCoins < coinsPerBar"
              @click="trade({ type: 'EXCHANGE_BAR', qty: 1 })">
              금괴 1개 교환
              <small>-{{ coinsPerBar }}금화 · +1금괴</small>
            </button>
            <button type="button"
              :disabled="locked || !shopOpen || game.wealth.goldBars < 1"
              @click="trade({ type: 'EXCHANGE_COIN', qty: 1 })">
              금화 {{ coinsPerBar }}개 교환
              <small>-1금괴 · +{{ coinsPerBar }}금화</small>
            </button>
          </div>
          <p class="asset-hint">칩 회수는 금화로 교환한 뒤 판매합니다.</p>
        </article>

        <article class="asset-card bond-card">
          <div class="asset-head">
            <img :src="assetIcons.bond" alt="채권" class="asset-icon" />
            <div>
              <strong>채권</strong>
              <small>원금 {{ money(bondPrice) }}칩 · 정산 {{ bondRounds }}판 만기</small>
              <small>만기 {{ money(bondPrice + bondInterest) }}칩 · 조기 {{ money(bondPrice) }}칩 · 보유 {{ game.wealth.bonds.length }}장</small>
            </div>
          </div>
          <div class="trade-group">
            <button type="button" class="primary"
              :disabled="locked || !shopOpen || game.wallet < bondPrice"
              @click="trade({ type: 'BUY_BOND', qty: 1 })">
              채권 1장 매입
              <small>-{{ money(bondPrice) }}칩 · +1채권 ({{ game.settledRounds + bondRounds }}판 만기)</small>
            </button>
          </div>
          <ul v-if="game.wealth.bonds.length" class="bond-list" aria-label="보유 채권 목록">
            <li v-for="(bond, idx) in game.wealth.bonds" :key="bond.id">
              <div class="bond-row">
                <div>
                  <strong>채권 #{{ idx + 1 }}</strong>
                  <small v-if="isBondMatured(bond, game.settledRounds)" class="matured">
                    만기 도달 · 상환액 {{ money(bondRedemptionValue(bond, game.settledRounds)) }}칩
                  </small>
                  <small v-else>
                    만기까지 {{ bondRemainingRounds(bond, game.settledRounds) }}판 · 현재 {{ money(bond.principal) }}칩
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
    </section>

    <section class="prop-shop" aria-label="소품 상점">
      <h3>소품 상점</h3>
      <ul class="prop-grid">
        <li v-for="id in items" :key="id">
          <div class="preview" aria-hidden="true">
            <div v-if="catalog[id].slot === 'table'" class="swatch" :data-felt="id" :style="{ backgroundImage: `url(${tableArt})` }" />
            <div v-else class="sprite" :class="{ back: catalog[id].slot === 'cardBack' }" :style="spriteStyle(id)" />
          </div>
          <strong>{{ catalog[id].name }}</strong>
          <small>{{ money(catalog[id].price) }}칩<template v-if="game.owned.includes(id)"> · 보유 중</template></small>
          <button v-if="!game.owned.includes(id)" :aria-label="catalog[id].name + ' 구매'" type="button"
            :disabled="locked || !shopOpen || game.wallet < catalog[id].price" @click="emit('buy', id)">구매</button>
          <button v-else type="button" :aria-label="catalog[id].name + (game.equipped[catalog[id].slot] === id ? ' 장착됨' : ' 장착')"
            :disabled="locked || !shopOpen || (game.equipped[catalog[id].slot] === id && (catalog[id].slot === 'cardBack' || catalog[id].slot === 'table'))"
            @click="emit('equip', id)">
            {{ game.equipped[catalog[id].slot] === id ? (catalog[id].slot === 'cardBack' || catalog[id].slot === 'table' ? '장착 중' : '해제') : '장착' }}
          </button>
        </li>
      </ul>
    </section>

    <section class="mob-wardrobe" aria-label="내 모브 옷장 바로가기">
      <div class="wardrobe-head">
        <MobAvatar
          class="wardrobe-avatar"
          :outfit="game.mobWardrobe.outfit"
          pose="idle"
          :label="game.mobWardrobe.playerName"
          variant="player"
        />
        <div class="wardrobe-meta">
          <h3>내 모브 꾸미기 · 평행세계 &amp; 레어 옷장</h3>
          <p class="wardrobe-name">
            현재 이름: <strong>{{ game.mobWardrobe.playerName }}</strong>
            · 보유 {{ game.mobWardrobe.owned.length }} / {{ mobItemIds.length }}종
          </p>
          <small>헤진 의상·신체 결손/붕대·털색·안대·고액 레어 장비와 이름 직접 설정은 상단 [내 모브] 탭에서 이용할 수 있습니다.</small>
          <div class="wardrobe-btns">
            <button type="button" class="primary" @click="emit('openMob')">내 모브 꾸미기 열기</button>
          </div>
        </div>
      </div>
    </section>
  </section>
</template>

<style scoped>
.shop { display:grid; gap:14px; }
.shop h3 { margin:0 0 8px; font-size:.96rem; color:#f2cc76; }
.shop-note,.asset-hint { margin:0; color:#c7d4cc; font-size:.82rem; }
.scene-banner { display:flex; align-items:center; gap:12px; padding:10px 12px; border-radius:10px; background:#142826; border:1px solid #d2b26e80; }
.scene-portrait { width:92px; height:92px; flex:none; }
.gold-bar-scene { width:clamp(108px, 35vw, 240px); flex:none; }
.scene-copy { display:grid; gap:5px; }
.scene-bubble { display:inline-block; width:fit-content; padding:3px 10px; border-radius:10px; background:#0e1d1b; color:#fff0c4; font-weight:700; font-size:.88rem; }
.scene-detail { margin:0; display:flex; align-items:center; gap:6px; color:#f5f1dc; font-size:.84rem; }
.inline-icon { width:20px; height:20px; object-fit:contain; }
.purchase-note { display:flex; align-items:center; gap:8px; padding:6px 10px; border-radius:9px; background:#1b2c2a; border:1px solid #ffffff22; }
.shop-portrait { width:56px; height:56px; flex:none; }
.asset-grid { display:grid; gap:10px; }
.asset-card { display:grid; gap:8px; padding:11px; border-radius:10px; background:#202d2b; border:1px solid #ffffff26; }
.asset-head { display:flex; align-items:center; gap:10px; }
.asset-head > div { display:grid; gap:2px; }
.asset-head small { color:#c4d3c9; font-size:.79rem; }
.asset-icon { width:44px; height:44px; object-fit:contain; flex:none; }
.trade-group { display:flex; flex-wrap:wrap; gap:6px; }
.trade-group button { display:grid; gap:1px; text-align:left; font-size:.82rem; }
.trade-group button small { color:#c4d3c9; font-size:.71rem; font-weight:500; }
.trade-group button.primary small { color:#233126; }
.bond-list { list-style:none; margin:0; padding:0; display:grid; gap:6px; }
.bond-list li { display:grid; gap:6px; padding:8px 10px; border-radius:8px; background:#182423; border:1px solid #ffffff1c; }
.bond-row { display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; }
.bond-row > div { display:grid; gap:2px; }
.bond-row small { color:#c4d3c9; font-size:.78rem; }
.bond-row small.matured { color:#f2cc76; font-weight:650; }
.early-confirm { padding:8px; border-radius:7px; background:#26231c; border:1px solid #d4a65380; display:grid; gap:6px; font-size:.82rem; }
.early-confirm p { margin:0; color:#f8e6bd; }
.early-actions { display:flex; flex-wrap:wrap; gap:6px; }
.prop-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(116px,1fr)); gap:9px; list-style:none; margin:0; padding:0; }
.prop-grid li { display:grid; padding:9px; gap:5px; text-align:center; background:#202d2d; border:1px solid #ffffff25; border-radius:8px; font-size:.86rem; }
.prop-grid li small { color:#c7d4cc; }
.preview { display:grid; place-items:center; height:52px; }
.sprite { width:48px; background-repeat:no-repeat; }
.sprite.back { width:34px; border-radius:4px; }
.swatch { width:56px; height:36px; border-radius:5px; background-size:210%; background-position:center 64%; }
.swatch[data-felt="felt_wine"] { filter:hue-rotate(219deg) saturate(.8); }
.swatch[data-felt="felt_midnight"] { filter:hue-rotate(95deg) saturate(.62); }
.mob-wardrobe { display:grid; gap:10px; padding-top:4px; border-top:1px solid #ffffff20; }
.wardrobe-head { display:flex; align-items:center; gap:12px; padding:10px 12px; border-radius:10px; background:#192927; border:1px solid #c29c5a66; flex-wrap:wrap; }
.wardrobe-avatar { width:84px !important; height:84px !important; }
.wardrobe-meta { display:grid; gap:4px; flex:1; min-width:200px; }
.wardrobe-meta h3 { margin:0; }
.wardrobe-name { margin:0; font-size:.88rem; color:#f5f1dc; }
.wardrobe-name strong { color:#f2cc76; }
.wardrobe-meta small { color:#c7d4cc; font-size:.78rem; }
.wardrobe-btns { margin-top:2px; }
.mob-preview { height:60px; }
.mob-item-svg { width:58px; height:58px; display:block; }
</style>
