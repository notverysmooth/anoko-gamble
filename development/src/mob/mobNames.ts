import { nextUint32, type PrngState } from '../seotda/prng'

function nextInt(state: PrngState, bound: number): { value: number; state: PrngState } {
  const step = nextUint32(state)
  return { value: step.value % bound, state: step.next }
}
import {
  DEFAULT_MOB_OWNED,
  canonicalizeScars,
  defaultMobOutfit,
  isMobItem,
  normalizeMobOutfit,
  validMobOutfit,
  type MobFaceId,
  type MobFurId,
  type MobGarmentId,
  type MobHatId,
  type MobItemId,
  type MobMarkId,
  type MobOutfit,
  type MobPropId,
  type MobScarKind,
  type MobWatchId,
} from './mobWardrobe'

export const MOB_INITIAL_BANKROLL = 240

export type NpcPersonaMob = 'timid' | 'bluff'

export type NpcMobProfile = {
  id: string
  name: string
  persona: NpcPersonaMob
  outfit: MobOutfit
  chips: number
  initialChips: number
}

export type MobRosterState = {
  seq: number
  prngState: PrngState
  timid: NpcMobProfile
  bluff: NpcMobProfile
}

export type MobWardrobeState = {
  playerName: string
  owned: MobItemId[]
  outfit: MobOutfit
}

export type CutsceneRecord = {
  roundId: string
  gameId: 'blackjack' | 'seotda' | 'poker' | 'holdem'
  victimKind: 'player' | 'npc'
  victimName: string
  outfit: MobOutfit
  bannerText: string
  fastForwarded: boolean
}

const MODIFIERS = [
  '졸린', '반짝이는', '수상한', '느긋한', '겁쟁이', '허풍쟁이',
  '새벽반', '야근중', '도망친', '단골', '신입', '베테랑',
  '럭키', '말없는', '소심한', '당당한', '배고픈', '노련한',
  '평행세계', '생존한', '기워입은', '상처입은',
] as const

const NOUNS = [
  '모브', '파자마', '단추', '주머니', '동전', '카드꾼',
  '승부사', '구름', '솜뭉치', '야식', '별빛', '달빛',
  '손님', '타짜', '도전자', '관전자', '토벌대', '생존자',
] as const

const FUR_POOL: readonly MobFurId[] = ['slate', 'slate', 'slate', 'cream', 'ash', 'peach', 'mint']
const NORMAL_GARMENT_POOL: readonly MobGarmentId[] = ['lavender', 'pistachio', 'rose', 'cream', 'sky', 'apricot']
const DARK_GARMENT_POOL: readonly MobGarmentId[] = ['tattered', 'hospital', 'patched_coat']
const DARK_SCAR_POOL: readonly MobScarKind[] = ['ear_notch', 'ear_missing', 'bandage_head', 'arm_sling', 'stitch_body']
const MARK_POOL: readonly MobMarkId[] = ['plain', 'moon', 'star', 'patch_x']
const FACE_POOL: readonly MobFaceId[] = ['none', 'none', 'none', 'blush', 'bandaid', 'dark_circles', 'glasses_round', 'eyepatch']
const HAT_POOL: readonly MobHatId[] = ['beanie', 'cap', 'beret', 'bucket', 'tattered_hood', 'paper_bag']
const PROP_POOL: readonly MobPropId[] = ['sasumata', 'nunchaku', 'microphone', 'broken_sasumata', 'coffee_mug']

export function sanitizePlayerMobName(raw: string): string | null {
  const cleaned = raw.replace(/[\r\n\t]+/g, ' ').trim()
  if (cleaned.length < 1 || cleaned.length > 16) return null
  return cleaned
}

export function rollMobName(
  prngState: PrngState,
  excludeNames: readonly string[] = [],
  prefix?: string,
): { name: string; prngState: PrngState } {
  let state = prngState
  const excluded = new Set(excludeNames)
  for (let attempt = 0; attempt < 24; attempt++) {
    const r1 = nextInt(state, MODIFIERS.length)
    state = r1.state
    const r2 = nextInt(state, NOUNS.length)
    state = r2.state
    const candidate = `${prefix ? prefix + ' ' : ''}${MODIFIERS[r1.value]} ${NOUNS[r2.value]}`
    if (!excluded.has(candidate)) return { name: candidate, prngState: state }
  }
  const r = nextInt(state, 900)
  return { name: `모브 #${100 + r.value}`, prngState: r.state }
}

export function rollRandomMobOutfit(prngState: PrngState): { outfit: MobOutfit; prngState: PrngState } {
  let state = prngState
  const f = nextInt(state, FUR_POOL.length); state = f.state
  const parallelRoll = nextInt(state, 100); state = parallelRoll.state
  const isParallel = parallelRoll.value < 28
  const gPool = isParallel ? DARK_GARMENT_POOL : NORMAL_GARMENT_POOL
  const g = nextInt(state, gPool.length); state = g.state
  const scarIdx = nextInt(state, DARK_SCAR_POOL.length); state = scarIdx.state
  const m = nextInt(state, MARK_POOL.length); state = m.state
  const faceIdx = nextInt(state, FACE_POOL.length); state = faceIdx.state
  const hatRoll = nextInt(state, 100); state = hatRoll.state
  const hatIdx = nextInt(state, HAT_POOL.length); state = hatIdx.state
  const watchRoll = nextInt(state, 100); state = watchRoll.state
  const propRoll = nextInt(state, 100); state = propRoll.state
  const propIdx = nextInt(state, PROP_POOL.length); state = propIdx.state

  const hat: MobHatId = hatRoll.value < 78 ? HAT_POOL[hatIdx.value]! : 'none'
  const watch: MobWatchId = watchRoll.value < 18 ? 'gold-watch' : (isParallel && watchRoll.value < 52 ? 'wrist_bandage' : 'none')
  const prop: MobPropId = propRoll.value < 58 ? PROP_POOL[propIdx.value]! : 'none'

  const scarIdx2 = nextInt(state, DARK_SCAR_POOL.length); state = scarIdx2.state
  const scars: MobScarKind[] = isParallel
    ? canonicalizeScars(
        parallelRoll.value < 12
          ? [DARK_SCAR_POOL[scarIdx.value]!, DARK_SCAR_POOL[scarIdx2.value]!]
          : [DARK_SCAR_POOL[scarIdx.value]!],
      )
    : []

  return {
    outfit: {
      fur: FUR_POOL[f.value]!,
      scars,
      garment: gPool[g.value]!,
      mark: MARK_POOL[m.value]!,
      face: FACE_POOL[faceIdx.value]!,
      hat,
      watch,
      prop,
    },
    prngState: state,
  }
}

export function generateNpcMob(
  seq: number,
  persona: NpcPersonaMob,
  prngState: PrngState,
  excludeNames: readonly string[] = [],
  bankroll = MOB_INITIAL_BANKROLL,
): { mob: NpcMobProfile; prngState: PrngState } {
  const nameRes = rollMobName(prngState, excludeNames)
  const outfitRes = rollRandomMobOutfit(nameRes.prngState)
  return {
    mob: {
      id: `mob-${persona}-${seq}`,
      name: nameRes.name,
      persona,
      outfit: outfitRes.outfit,
      chips: bankroll,
      initialChips: bankroll,
    },
    prngState: outfitRes.prngState,
  }
}

export function defaultMobWardrobe(): MobWardrobeState {
  return {
    playerName: '내 모브',
    owned: [...DEFAULT_MOB_OWNED],
    outfit: { ...defaultMobOutfit, scars: [...defaultMobOutfit.scars] },
  }
}

export function defaultMobRoster(seed = 150001): MobRosterState {
  const s1 = generateNpcMob(1, 'timid', seed >>> 0, [])
  const s2 = generateNpcMob(2, 'bluff', s1.prngState, [s1.mob.name])
  return {
    seq: 2,
    prngState: s2.prngState,
    timid: s1.mob,
    bluff: s2.mob,
  }
}

export function migrateMobWardrobe(raw: unknown): MobWardrobeState | null {
  if (!raw || typeof raw !== 'object') return null
  const w = raw as Partial<MobWardrobeState>
  if (typeof w.playerName !== 'string' || w.playerName.trim().length === 0 || w.playerName.length > 24) return null
  if (!Array.isArray(w.owned) || !w.owned.every(isMobItem)) return null
  const outfit = normalizeMobOutfit(w.outfit)
  if (!outfit) return null
  const ownedSet = new Set<MobItemId>([...DEFAULT_MOB_OWNED, ...w.owned])
  return {
    playerName: w.playerName,
    owned: [...ownedSet],
    outfit,
  }
}

function migrateNpcMobProfile(raw: unknown, persona: NpcPersonaMob): NpcMobProfile | null {
  if (!raw || typeof raw !== 'object') return null
  const m = raw as Partial<NpcMobProfile>
  if (
    typeof m.id !== 'string' || m.id.length === 0
    || typeof m.name !== 'string' || m.name.trim().length === 0 || m.name.length > 32
    || m.persona !== persona
    || typeof m.chips !== 'number' || !Number.isSafeInteger(m.chips) || m.chips < 0
    || typeof m.initialChips !== 'number' || !Number.isSafeInteger(m.initialChips) || m.initialChips <= 0
  ) return null
  const outfit = normalizeMobOutfit(m.outfit)
  if (!outfit) return null
  return {
    id: m.id,
    name: m.name,
    persona,
    outfit,
    chips: m.chips,
    initialChips: m.initialChips,
  }
}

export function migrateMobRoster(raw: unknown): MobRosterState | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Partial<MobRosterState>
  if (
    typeof r.seq !== 'number' || !Number.isSafeInteger(r.seq) || r.seq < 2
    || typeof r.prngState !== 'number' || !Number.isSafeInteger(r.prngState)
  ) return null
  const timid = migrateNpcMobProfile(r.timid, 'timid')
  const bluff = migrateNpcMobProfile(r.bluff, 'bluff')
  if (!timid || !bluff) return null
  return { seq: r.seq, prngState: r.prngState, timid, bluff }
}

export function migrateCutsceneRecord(raw: unknown): CutsceneRecord | null {
  if (!raw || typeof raw !== 'object') return null
  const c = raw as Partial<CutsceneRecord>
  if (
    typeof c.roundId !== 'string' || c.roundId.length === 0
    || (c.gameId !== 'blackjack' && c.gameId !== 'seotda' && c.gameId !== 'poker' && c.gameId !== 'holdem')
    || (c.victimKind !== 'player' && c.victimKind !== 'npc')
    || typeof c.victimName !== 'string' || c.victimName.length === 0
    || typeof c.bannerText !== 'string' || c.bannerText.length === 0
    || typeof c.fastForwarded !== 'boolean'
  ) return null
  const outfit = normalizeMobOutfit(c.outfit)
  if (!outfit) return null
  return {
    roundId: c.roundId,
    gameId: c.gameId,
    victimKind: c.victimKind,
    victimName: c.victimName,
    outfit,
    bannerText: c.bannerText,
    fastForwarded: c.fastForwarded,
  }
}

export function validMobWardrobe(raw: unknown): raw is MobWardrobeState {
  if (!raw || typeof raw !== 'object') return false
  const w = raw as MobWardrobeState
  return typeof w.playerName === 'string' && w.playerName.trim().length > 0 && w.playerName.length <= 24
    && Array.isArray(w.owned) && w.owned.every(isMobItem)
    && validMobOutfit(w.outfit)
}

function validNpcMobProfile(raw: unknown, persona: NpcPersonaMob): raw is NpcMobProfile {
  if (!raw || typeof raw !== 'object') return false
  const m = raw as NpcMobProfile
  return typeof m.id === 'string' && m.id.length > 0
    && typeof m.name === 'string' && m.name.trim().length > 0 && m.name.length <= 32
    && m.persona === persona
    && validMobOutfit(m.outfit)
    && typeof m.chips === 'number' && Number.isSafeInteger(m.chips) && m.chips >= 0
    && typeof m.initialChips === 'number' && Number.isSafeInteger(m.initialChips) && m.initialChips > 0
}

export function validMobRoster(raw: unknown): raw is MobRosterState {
  if (!raw || typeof raw !== 'object') return false
  const r = raw as MobRosterState
  return typeof r.seq === 'number' && Number.isSafeInteger(r.seq) && r.seq >= 2
    && typeof r.prngState === 'number' && Number.isSafeInteger(r.prngState)
    && validNpcMobProfile(r.timid, 'timid')
    && validNpcMobProfile(r.bluff, 'bluff')
}

export function validCutsceneRecord(raw: unknown): raw is CutsceneRecord {
  if (!raw || typeof raw !== 'object') return false
  const c = raw as CutsceneRecord
  return typeof c.roundId === 'string' && c.roundId.length > 0
    && (c.gameId === 'blackjack' || c.gameId === 'seotda' || c.gameId === 'poker' || c.gameId === 'holdem')
    && (c.victimKind === 'player' || c.victimKind === 'npc')
    && typeof c.victimName === 'string' && c.victimName.length > 0
    && validMobOutfit(c.outfit)
    && typeof c.bannerText === 'string' && c.bannerText.length > 0
    && typeof c.fastForwarded === 'boolean'
}
