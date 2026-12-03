<script setup lang="ts">
import { score, type Round } from './blackjackEngine'
import type { Item } from './blackjackCatalog'
import { spriteStyle } from './blackjackArt'
import { playingCardUrl } from '../poker/pokerArt'

defineProps<{ round: Round | null; back: Item }>()
const suitNames = { '♠': '스페이드', '♥': '하트', '♣': '클럽', '♦': '다이아몬드' }
</script>

<template>
  <div class="hands">
    <section v-for="side in (['dealer', 'player'] as const)" :key="side" :aria-label="side === 'dealer' ? '딜러 패' : '내 패'">
      <div class="hand-label">
        <span>{{ side === 'dealer' ? '딜러' : '내 카드' }}</span>
        <strong v-if="round">{{ side === 'dealer' && round.phase === 'PLAYER_TURN'
          ? '공개 ' + score(round.dealerCards.slice(0, 1)).total
          : score(side === 'dealer' ? round.dealerCards : round.playerCards).total }}</strong>
      </div>
      <div class="cards">
        <template v-if="round">
          <div v-for="(card, i) in side === 'dealer' ? round.dealerCards : round.playerCards" :key="i" class="card-unit">
            <template v-if="side === 'dealer' && i === 1 && round.phase === 'PLAYER_TURN'">
              <div class="card back" role="img" aria-label="비공개 카드" :style="spriteStyle(back)" />
              <span class="card-caption muted" aria-hidden="true">비공개</span>
            </template>
            <template v-else>
              <div class="card face" role="img" :aria-label="suitNames[card.suit] + ' ' + card.rank">
                <img class="card-img" :src="playingCardUrl(card.suit, card.rank)" alt="" draggable="false" />
              </div>
              <span class="card-caption" :class="{ red: card.suit === '♥' || card.suit === '♦' }" aria-hidden="true">
                {{ card.rank }}{{ card.suit }}
              </span>
            </template>
          </div>
        </template>
        <div v-else v-for="n in 2" :key="n" class="card empty" aria-hidden="true" />
      </div>
    </section>
  </div>
</template>

<style scoped>
.hands { display:grid; gap:12px; min-width:0; }
.hand-label { display:flex; gap:12px; justify-content:space-between; align-items:center; margin-bottom:7px; color:#e7ebdf; font-size:.85rem; }
.hand-label strong { border-radius:20px; background:#101a18d9; color:#ffebb9; padding:2px 9px; font-variant-numeric:tabular-nums; }
.cards { display:flex; flex-wrap:wrap; gap:8px; min-width:0; }
.card-unit { display:grid; justify-items:center; gap:4px; }
.card { box-sizing:border-box; display:block; width:clamp(66px, 11vw, 92px); aspect-ratio:2 / 3 !important; border-radius:6px; flex:none; }
.face,.back { animation:deal-card 150ms ease-out; }
@keyframes deal-card { from { opacity:.65; transform:translateY(-3px); } }
.face { position:relative; background:transparent; filter:drop-shadow(0 2px 5px #0008); }
.card-img { width:100%; height:100%; object-fit:contain; display:block; }
.back { box-shadow:0 2px 5px #0008; background-repeat:no-repeat; }
.empty { border:1px dashed #d9d8b87b; background:#0c252141; }
.card-caption {
  display:inline-block;
  padding:1px 7px;
  border-radius:8px;
  background:#0d1d1be8;
  border:1px solid #ffffff2e;
  color:#f7f3e0;
  font-size:.82rem;
  font-weight:800;
  line-height:1.2;
  font-variant-numeric:tabular-nums;
  white-space:nowrap;
}
.card-caption.red { color:#ff98a8; border-color:#ff98a84d; }
.card-caption.muted { color:#b9c8be; border-color:#ffffff1f; font-size:.74rem; }
</style>
