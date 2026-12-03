<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { canShop, type Game, type Move } from '../blackjack/blackjackEngine'
import {
  canonicalizeScars,
  composeHatInnerSvg,
  composeMobBodyInnerSvg,
  defaultMobOutfit,
  MOB_SHOP_CATALOG,
  mobItemIds,
  previewItemInnerSvg,
  type MobFaceId,
  type MobFurId,
  type MobGarmentId,
  type MobHatId,
  type MobItemId,
  type MobMarkId,
  type MobOutfit,
  type MobPose,
  type MobPropId,
  type MobScarKind,
  type MobSlot,
  type MobWatchId,
} from './mobWardrobe'

const props = defineProps<{
  game: Game
  locked: boolean
}>()

const emit = defineEmits<{
  move: [Move]
}>()

type FilterKey = 'parallel' | 'rare' | 'all' | 'fur' | 'scar' | 'garment' | 'face' | 'hat' | 'mark_watch' | 'prop'

const FILTERS: readonly { key: FilterKey; label: string }[] = [
  { key: 'parallel', label: '평행세계·결손' },
  { key: 'rare', label: '레어·고액' },
  { key: 'all', label: '전체' },
  { key: 'scar', label: '결손·붕대' },
  { key: 'fur', label: '털색' },
  { key: 'garment', label: '의상' },
  { key: 'face', label: '얼굴·안경' },
  { key: 'hat', label: '모자' },
  { key: 'mark_watch', label: '자수·손목' },
  { key: 'prop', label: '소품' },
]

const POSES: readonly { key: MobPose; label: string }[] = [
  { key: 'idle', label: '기본' },
  { key: 'thinking', label: '고민' },
  { key: 'raise', label: '레이즈' },
  { key: 'win', label: '승리' },
  { key: 'fold', label: '폴드' },
  { key: 'bust', label: '패배' },
]

const activeFilter = ref<FilterKey>('parallel')
const previewPose = ref<MobPose>('idle')
const hatDropPreview = ref(false)
const nameDraft = ref(props.game.mobWardrobe.playerName)

watch(
  () => props.game.mobWardrobe.playerName,
  val => {
    nameDraft.value = val
  },
)

const shopOpen = computed(() => canShop(props.game))
const outfit = computed(() => props.game.mobWardrobe.outfit)
const ownedSet = computed(() => new Set(props.game.mobWardrobe.owned))
const money = (n: number) => n.toLocaleString('ko-KR')

const bodySvg = computed(() => composeMobBodyInnerSvg(outfit.value, previewPose.value))
const hatSvg = computed(() => composeHatInnerSvg(outfit.value.hat))

const trimmedName = computed(() => nameDraft.value.replace(/[\r\n\t]+/g, ' ').trim())
const canSaveName = computed(
  () =>
    !props.locked
    && shopOpen.value
    && trimmedName.value.length >= 1
    && trimmedName.value.length <= 16
    && trimmedName.value !== props.game.mobWardrobe.playerName,
)

function saveCustomName() {
  if (!canSaveName.value) return
  emit('move', { type: 'SET_PLAYER_MOB_NAME', name: trimmedName.value })
}

function isEquipped(id: MobItemId): boolean {
  const entry = MOB_SHOP_CATALOG[id]
  if (entry.slot === 'scar') {
    if (entry.value === 'none') return outfit.value.scars.length === 0
    return outfit.value.scars.includes(entry.value as MobScarKind)
  }
  return outfit.value[entry.slot] === entry.value
}

function itemTag(id: MobItemId): 'parallel' | 'rare' | undefined {
  const entry = MOB_SHOP_CATALOG[id] as { tag?: 'parallel' | 'rare' }
  return entry.tag
}

function itemDesc(id: MobItemId): string | undefined {
  const entry = MOB_SHOP_CATALOG[id] as { desc?: string }
  return entry.desc
}

const filteredItems = computed<MobItemId[]>(() => {
  const f = activeFilter.value
  return mobItemIds.filter(id => {
    const entry = MOB_SHOP_CATALOG[id]
    const tag = itemTag(id)
    if (f === 'all') return true
    if (f === 'parallel') return tag === 'parallel'
    if (f === 'rare') return tag === 'rare'
    if (f === 'mark_watch') return entry.slot === 'mark' || entry.slot === 'watch'
    return entry.slot === f
  })
})

const SLOT_LABELS: Record<MobSlot, string> = {
  fur: '털색',
  scar: '결손·흔적',
  garment: '의상',
  mark: '자수',
  face: '얼굴',
  hat: '모자',
  watch: '손목',
  prop: '소품',
}

function equippedLabelFor(slot: MobSlot): string {
  if (slot === 'scar') {
    const list = outfit.value.scars
    if (list.length === 0) return '멀쩡함'
    const names = list.map(v => {
      const hit = mobItemIds.find(id => MOB_SHOP_CATALOG[id].slot === 'scar' && MOB_SHOP_CATALOG[id].value === v)
      return hit ? MOB_SHOP_CATALOG[hit].name : v
    })
    return names.length === 1 ? names[0]! : `${names[0]} 외 ${names.length - 1}`
  }
  const val = outfit.value[slot]
  if (val === 'none') return '없음'
  const hit = mobItemIds.find(id => MOB_SHOP_CATALOG[id].slot === slot && MOB_SHOP_CATALOG[id].value === val)
  return hit ? MOB_SHOP_CATALOG[hit].name : String(val)
}

const equippedSummary = computed(() =>
  (['fur', 'scar', 'garment', 'face', 'hat', 'mark', 'watch', 'prop'] as const).map(slot => ({
    slot,
    label: SLOT_LABELS[slot],
    value: equippedLabelFor(slot),
  })),
)

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!
}

function randomizeOwnedOutfit() {
  if (props.locked || !shopOpen.value) return
  const bySlot = <T extends string>(slot: MobSlot, fallback: T): T[] => {
    const vals = props.game.mobWardrobe.owned
      .filter(id => MOB_SHOP_CATALOG[id].slot === slot)
      .map(id => MOB_SHOP_CATALOG[id].value as T)
    if (!vals.includes(fallback)) vals.push(fallback)
    return vals
  }
  const ownedScars = props.game.mobWardrobe.owned
    .filter(id => MOB_SHOP_CATALOG[id].slot === 'scar' && MOB_SHOP_CATALOG[id].value !== 'none')
    .map(id => MOB_SHOP_CATALOG[id].value as MobScarKind)
  const pickedScars = canonicalizeScars(ownedScars.filter(() => Math.random() < 0.45))

  const next: MobOutfit = {
    fur: pickRandom(bySlot<MobFurId>('fur', 'slate')),
    scars: pickedScars,
    garment: pickRandom(bySlot<MobGarmentId>('garment', 'none')),
    mark: pickRandom(bySlot<MobMarkId>('mark', 'plain')),
    face: pickRandom(bySlot<MobFaceId>('face', 'none')),
    hat: pickRandom(bySlot<MobHatId>('hat', 'none')),
    watch: pickRandom(bySlot<MobWatchId>('watch', 'none')),
    prop: pickRandom(bySlot<MobPropId>('prop', 'none')),
  }
  emit('move', { type: 'APPLY_MOB_OUTFIT', outfit: next })
}

function resetOutfit() {
  if (props.locked || !shopOpen.value) return
  emit('move', { type: 'APPLY_MOB_OUTFIT', outfit: { ...defaultMobOutfit, scars: [] } })
}
</script>

<template>
  <section class="studio" aria-label="내 모브 꾸미기">
    <p v-if="!shopOpen" class="studio-note">현재 진행 중인 판이 끝나면 구매·착용·이름 변경을 할 수 있습니다.</p>

    <div class="hero-card">
      <div class="preview-col">
        <div class="stage-frame" :class="['pose-' + previewPose, { dropped: hatDropPreview }]" role="img" :aria-label="game.mobWardrobe.playerName">
          <svg viewBox="0 0 320 320" class="stage-svg" aria-hidden="true">
            <rect x="6" y="6" width="308" height="308" rx="46" fill="#182725" stroke="#dfb965" stroke-width="5" />
            <g v-if="!hatDropPreview" v-html="bodySvg" />
            <g v-else opacity="0.22" v-html="bodySvg" />
            <g
              v-if="hatSvg"
              :transform="hatDropPreview ? 'translate(178 232) rotate(18)' : 'translate(161 72)'"
              v-html="hatSvg"
            />
          </svg>
        </div>

        <div class="pose-strip" role="group" aria-label="포즈 미리보기">
          <button
            v-for="p in POSES"
            :key="p.key"
            type="button"
            class="mini-btn"
            :aria-pressed="previewPose === p.key && !hatDropPreview"
            @click="previewPose = p.key; hatDropPreview = false"
          >
            {{ p.label }}
          </button>
          <button
            type="button"
            class="mini-btn accent"
            :disabled="outfit.hat === 'none'"
            :aria-pressed="hatDropPreview"
            @click="hatDropPreview = !hatDropPreview"
          >
            모자 툭
          </button>
        </div>
      </div>

      <div class="meta-col">
        <div class="title-row">
          <h3>내 모브 꾸미기</h3>
          <span class="owned-count">보유 {{ game.mobWardrobe.owned.length }} / {{ mobItemIds.length }}</span>
        </div>
        <p class="subtitle">
          평행세계의 헤진 의상·신체 결손·붕대부터 고액 하이롤러 레어 장비까지 자유롭게 조합할 수 있습니다.
          모든 테이블과 패배 연출(〈모자만 툭〉)에 즉시 반영됩니다.
        </p>

        <form class="name-form" @submit.prevent="saveCustomName">
          <label class="sr-only" for="mob-name-input">모브 이름</label>
          <input
            id="mob-name-input"
            v-model="nameDraft"
            type="text"
            maxlength="16"
            placeholder="모브 이름 (최대 16자)"
            :disabled="locked || !shopOpen"
          />
          <button type="submit" class="primary" :disabled="!canSaveName">이름 저장</button>
          <button
            type="button"
            :disabled="locked || !shopOpen"
            @click="emit('move', { type: 'REROLL_PLAYER_MOB_NAME' })"
          >
            랜덤 이름
          </button>
        </form>

        <div class="quick-actions">
          <button type="button" :disabled="locked || !shopOpen" @click="randomizeOwnedOutfit">보유품 랜덤 코디</button>
          <button type="button" :disabled="locked || !shopOpen" @click="resetOutfit">기본 복장 복원</button>
        </div>

        <dl class="equipped-grid">
          <div v-for="s in equippedSummary" :key="s.slot">
            <dt>{{ s.label }}</dt>
            <dd>{{ s.value }}</dd>
          </div>
        </dl>
      </div>
    </div>

    <div class="filter-bar" role="tablist" aria-label="꾸미기 분류">
      <button
        v-for="f in FILTERS"
        :key="f.key"
        type="button"
        role="tab"
        :aria-selected="activeFilter === f.key"
        :class="['filter-btn', { active: activeFilter === f.key, parallel: f.key === 'parallel', rare: f.key === 'rare' }]"
        @click="activeFilter = f.key"
      >
        {{ f.label }}
      </button>
    </div>

    <ul class="item-grid">
      <li
        v-for="id in filteredItems"
        :key="id"
        :class="['item-card', { equipped: isEquipped(id), 'is-parallel': itemTag(id) === 'parallel', 'is-rare': itemTag(id) === 'rare' }]"
      >
        <span v-if="itemTag(id) === 'parallel'" class="tag-pill parallel">평행세계</span>
        <span v-else-if="itemTag(id) === 'rare'" class="tag-pill rare">레어</span>

        <div class="thumb" aria-hidden="true">
          <svg viewBox="0 0 320 320" class="thumb-svg">
            <g v-html="previewItemInnerSvg(id)" />
          </svg>
        </div>

        <strong>{{ MOB_SHOP_CATALOG[id].name }}</strong>
        <span v-if="itemDesc(id)" class="item-desc">{{ itemDesc(id) }}</span>
        <small>
          {{ MOB_SHOP_CATALOG[id].price === 0 ? '무료' : money(MOB_SHOP_CATALOG[id].price) + '칩' }}
          <template v-if="ownedSet.has(id)"> · 보유 중</template>
        </small>

        <button
          v-if="!ownedSet.has(id)"
          type="button"
          :disabled="locked || !shopOpen || game.wallet < MOB_SHOP_CATALOG[id].price"
          @click="emit('move', { type: 'BUY_MOB_ITEM', item: id })"
        >
          구매
        </button>
        <button
          v-else
          type="button"
          :class="{ primary: isEquipped(id) }"
          :disabled="locked || !shopOpen"
          @click="emit('move', { type: 'EQUIP_MOB_ITEM', item: id })"
        >
          {{
            isEquipped(id)
              ? (MOB_SHOP_CATALOG[id].slot === 'fur' || id === 'scar_none' ? '적용 중' : '해제')
              : (id === 'scar_none' ? '전체 해제' : '착용')
          }}
        </button>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.studio { display: grid; gap: 12px; }
.studio-note { margin: 0; color: #f1cc79; font-size: 0.84rem; padding: 7px 10px; border-radius: 8px; background: #26221a; border: 1px solid #d4a85266; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); }

.hero-card {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  padding: 13px;
  border-radius: 12px;
  background: linear-gradient(155deg, #1b2c2a, #171f24);
  border: 1px solid #d4b06a66;
}
.preview-col {
  display: grid;
  justify-items: center;
  gap: 8px;
  flex: 0 0 auto;
}
.stage-frame {
  width: 164px;
  height: 164px;
  border-radius: 16px;
  overflow: hidden;
  box-shadow: 0 8px 20px #00000045;
}
.stage-frame.pose-fold,
.stage-frame.pose-bust {
  filter: saturate(0.75);
}
.stage-svg { width: 100%; height: 100%; display: block; }

.pose-strip {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 4px;
  max-width: 196px;
}
.mini-btn {
  padding: 3px 7px;
  font-size: 0.74rem;
  border-radius: 6px;
  border: 1px solid #ffffff2b;
  background: #233330;
  color: #e4ede7;
  cursor: pointer;
}
.mini-btn[aria-pressed="true"] {
  background: #e2be6c;
  color: #1c241d;
  border-color: #f3d78f;
  font-weight: 700;
}
.mini-btn.accent {
  border-color: #c97a7a80;
  color: #f4c6c6;
}
.mini-btn:disabled { opacity: 0.42; cursor: not-allowed; }

.meta-col {
  flex: 1 1 280px;
  display: grid;
  gap: 8px;
  align-content: start;
}
.title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.title-row h3 { margin: 0; font-size: 1.02rem; color: #f4d07d; }
.owned-count { font-size: 0.78rem; color: #c7d6cd; padding: 2px 8px; border-radius: 99px; background: #101b1a; border: 1px solid #ffffff20; }
.subtitle { margin: 0; font-size: 0.8rem; color: #c5d3ca; line-height: 1.42; }

.name-form {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}
.name-form input {
  flex: 1 1 140px;
  min-width: 120px;
  padding: 6px 9px;
  border-radius: 7px;
  border: 1px solid #ffffff33;
  background: #101b1a;
  color: #f5f2e6;
  font-size: 0.85rem;
}
.quick-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.equipped-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(112px, 1fr));
  gap: 5px;
  margin: 0;
}
.equipped-grid > div {
  padding: 4px 7px;
  border-radius: 7px;
  background: #121e1d;
  border: 1px solid #ffffff1a;
}
.equipped-grid dt { font-size: 0.68rem; color: #9fb3a8; }
.equipped-grid dd { margin: 1px 0 0; font-size: 0.78rem; color: #f2ebd8; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

.filter-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.filter-btn {
  padding: 5px 10px;
  border-radius: 8px;
  border: 1px solid #ffffff26;
  background: #1d2b2a;
  color: #d8e4dc;
  font-size: 0.8rem;
  cursor: pointer;
}
.filter-btn.parallel { border-color: #b584d866; }
.filter-btn.rare { border-color: #e6be6277; }
.filter-btn.active {
  background: #e2be6c;
  color: #1c241d;
  border-color: #f6dc99;
  font-weight: 700;
}

.item-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(132px, 1fr));
  gap: 9px;
  list-style: none;
  margin: 0;
  padding: 0;
}
.item-card {
  position: relative;
  display: grid;
  gap: 4px;
  padding: 10px 8px 9px;
  border-radius: 10px;
  text-align: center;
  background: #1e2b2b;
  border: 1px solid #ffffff24;
  font-size: 0.82rem;
  align-content: space-between;
}
.item-card.is-parallel {
  background: linear-gradient(180deg, #24212e, #1b2226);
  border-color: #a982cc55;
}
.item-card.is-rare {
  background: linear-gradient(180deg, #2b271c, #1d2424);
  border-color: #e4bd6266;
}
.item-card.equipped {
  border-color: #f2cc76;
  box-shadow: 0 0 0 1px #f2cc7666 inset;
}

.tag-pill {
  position: absolute;
  top: 6px;
  right: 6px;
  padding: 1px 5px;
  border-radius: 99px;
  font-size: 0.65rem;
  font-weight: 700;
}
.tag-pill.parallel { background: #4a355e; color: #ead7ff; }
.tag-pill.rare { background: #5a441a; color: #ffe59c; }

.thumb { display: grid; place-items: center; height: 74px; }
.thumb-svg { width: 72px; height: 72px; display: block; }
.item-card strong { color: #f6f1e2; font-size: 0.82rem; line-height: 1.25; }
.item-desc { color: #aebeb5; font-size: 0.7rem; line-height: 1.25; }
.item-card small { color: #c7d4cc; font-size: 0.74rem; }
</style>
