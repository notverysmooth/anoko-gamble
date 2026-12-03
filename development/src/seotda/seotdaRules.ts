import type { NpcPersona } from '../ai/adaptiveAi'

export type { NpcPersona }

export const SEOTDA_RULES_VERSION = 'seotda-watcher-v2'

export type SeotdaMode = '2card' | '3card'
export type SeatId = 0 | 1 | 2 | 3
export type SeatRole = 'player' | NpcPersona

export type HwatuKind = 'gwang' | 'yeol' | 'tti'
export type SeotdaMonth = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10

export type SeotdaCard = {
  readonly id: number
  readonly code: string
  readonly month: SeotdaMonth
  readonly kind: HwatuKind
  readonly label: string
}

export const SEOTDA_SEATS: readonly { readonly id: SeatId; readonly role: SeatRole; readonly name: string }[] = [
  { id: 0, role: 'player', name: '플레이어' },
  { id: 1, role: 'anoko', name: '아노코' },
  { id: 2, role: 'timid', name: '쫄보 모브' },
  { id: 3, role: 'bluff', name: '허세 모브' },
] as const

export const SEOTDA_CONFIG = {
  rulesVersion: SEOTDA_RULES_VERSION,
  anteOptions: [10, 20, 50, 100, 200, 500, 1000, 2000, 5000] as readonly number[],
  maxContributionMultiplier: 8, // 8A per seat so 삥/쿼터/하프/따당 have full room across 2 betting stages
  maxRaisesPerStage: 2,
  maxRematches: 2,
  npcSamples: 384,
  npcDelayMs: { min: 260, max: 620 },
  personas: {
    anoko: { callMargin: 0.03, raiseThreshold: 0.59, bluffRate: 0.06, line: '파… 파파.' },
    timid: { callMargin: 0.12, raiseThreshold: 0.72, bluffRate: 0.01, line: '…' },
    bluff: { callMargin: -0.01, raiseThreshold: 0.48, bluffRate: 0.14, line: '하아?' },
  } as const,
} as const

// Standard 20-card Seotda deck: months 1..10, 2 cards each (3 gwang, 8 yeol, 9 tti).
export const SEOTDA_DECK: readonly SeotdaCard[] = [
  { id: 0, code: '1-gwang', month: 1, kind: 'gwang', label: '1월 광' },
  { id: 1, code: '1-tti', month: 1, kind: 'tti', label: '1월 띠' },
  { id: 2, code: '2-yeol', month: 2, kind: 'yeol', label: '2월 열끗' },
  { id: 3, code: '2-tti', month: 2, kind: 'tti', label: '2월 띠' },
  { id: 4, code: '3-gwang', month: 3, kind: 'gwang', label: '3월 광' },
  { id: 5, code: '3-tti', month: 3, kind: 'tti', label: '3월 띠' },
  { id: 6, code: '4-yeol', month: 4, kind: 'yeol', label: '4월 열끗' },
  { id: 7, code: '4-tti', month: 4, kind: 'tti', label: '4월 띠' },
  { id: 8, code: '5-yeol', month: 5, kind: 'yeol', label: '5월 열끗' },
  { id: 9, code: '5-tti', month: 5, kind: 'tti', label: '5월 띠' },
  { id: 10, code: '6-yeol', month: 6, kind: 'yeol', label: '6월 열끗' },
  { id: 11, code: '6-tti', month: 6, kind: 'tti', label: '6월 띠' },
  { id: 12, code: '7-yeol', month: 7, kind: 'yeol', label: '7월 열끗' },
  { id: 13, code: '7-tti', month: 7, kind: 'tti', label: '7월 띠' },
  { id: 14, code: '8-gwang', month: 8, kind: 'gwang', label: '8월 광' },
  { id: 15, code: '8-yeol', month: 8, kind: 'yeol', label: '8월 열끗' },
  { id: 16, code: '9-yeol', month: 9, kind: 'yeol', label: '9월 열끗' },
  { id: 17, code: '9-tti', month: 9, kind: 'tti', label: '9월 띠' },
  { id: 18, code: '10-yeol', month: 10, kind: 'yeol', label: '10월 열끗' },
  { id: 19, code: '10-tti', month: 10, kind: 'tti', label: '10월 띠' },
] as const

export const SEOTDA_BY_CODE = new Map(SEOTDA_DECK.map(c => [c.code, c]))

export type SeotdaSpecial = 'ddangjabi' | 'amhaeng' | 'meong_gusa' | 'gusa' | null
export type SeotdaCategory = 'gwangddaeng' | 'ddaeng' | 'mid' | 'kkeut'

export type SeotdaHandEval = {
  baseRank: number
  name: string
  category: SeotdaCategory
  special: SeotdaSpecial
}

export const RANK_38_GWANG = 100
export const RANK_13_18_GWANG = 90
export const RANK_JANG_DDAENG = 80
export const RANK_9_DDAENG = 79
export const RANK_1_DDAENG = 71
export const RANK_ALLI = 66
export const RANK_DOKSA = 65
export const RANK_GUPPING = 64
export const RANK_JANGPPING = 63
export const RANK_JANGSA = 62
export const RANK_SERYUK = 61

export function rankLabel(baseRank: number): string {
  if (baseRank === RANK_38_GWANG) return '38광땡'
  if (baseRank === RANK_13_18_GWANG) return '13·18광땡'
  if (baseRank === RANK_JANG_DDAENG) return '장땡'
  if (baseRank >= RANK_1_DDAENG && baseRank <= RANK_9_DDAENG) return `${baseRank - 70}땡`
  if (baseRank === RANK_ALLI) return '알리'
  if (baseRank === RANK_DOKSA) return '독사'
  if (baseRank === RANK_GUPPING) return '구삥'
  if (baseRank === RANK_JANGPPING) return '장삥'
  if (baseRank === RANK_JANGSA) return '장사'
  if (baseRank === RANK_SERYUK) return '세륙'
  if (baseRank === 9) return '갑오'
  if (baseRank === 0) return '망통'
  return `${baseRank}끗`
}

// Pure 2-card recognition (order-independent), separate from multiplayer showdown.
export function evaluateSeotdaHand(a: SeotdaCard, b: SeotdaCard): SeotdaHandEval {
  const [c1, c2] = a.month <= b.month ? [a, b] : [b, a]
  const m1 = c1.month
  const m2 = c2.month

  if (m1 === 3 && m2 === 7 && c1.kind === 'gwang' && c2.kind === 'yeol') {
    return { baseRank: 0, name: '땡잡이', category: 'kkeut', special: 'ddangjabi' }
  }
  if (m1 === 4 && m2 === 7 && c1.kind === 'yeol' && c2.kind === 'yeol') {
    return { baseRank: 1, name: '암행어사', category: 'kkeut', special: 'amhaeng' }
  }
  if (m1 === 4 && m2 === 9) {
    if (c1.kind === 'yeol' && c2.kind === 'yeol') {
      return { baseRank: 3, name: '멍텅구리 구사', category: 'kkeut', special: 'meong_gusa' }
    }
    return { baseRank: 3, name: '구사', category: 'kkeut', special: 'gusa' }
  }

  if (c1.kind === 'gwang' && c2.kind === 'gwang') {
    if (m1 === 3 && m2 === 8) return { baseRank: RANK_38_GWANG, name: '38광땡', category: 'gwangddaeng', special: null }
    if (m1 === 1 && m2 === 3) return { baseRank: RANK_13_18_GWANG, name: '13광땡', category: 'gwangddaeng', special: null }
    if (m1 === 1 && m2 === 8) return { baseRank: RANK_13_18_GWANG, name: '18광땡', category: 'gwangddaeng', special: null }
  }

  if (m1 === m2) {
    const rank = 70 + m1
    const name = m1 === 10 ? '장땡' : `${m1}땡`
    return { baseRank: rank, name, category: 'ddaeng', special: null }
  }

  if (m1 === 1 && m2 === 2) return { baseRank: RANK_ALLI, name: '알리', category: 'mid', special: null }
  if (m1 === 1 && m2 === 4) return { baseRank: RANK_DOKSA, name: '독사', category: 'mid', special: null }
  if (m1 === 1 && m2 === 9) return { baseRank: RANK_GUPPING, name: '구삥', category: 'mid', special: null }
  if (m1 === 1 && m2 === 10) return { baseRank: RANK_JANGPPING, name: '장삥', category: 'mid', special: null }
  if (m1 === 4 && m2 === 10) return { baseRank: RANK_JANGSA, name: '장사', category: 'mid', special: null }
  if (m1 === 4 && m2 === 6) return { baseRank: RANK_SERYUK, name: '세륙', category: 'mid', special: null }

  const kkeut = (m1 + m2) % 10
  const name = kkeut === 9 ? '갑오' : kkeut === 0 ? '망통' : `${kkeut}끗`
  return { baseRank: kkeut, name, category: 'kkeut', special: null }
}

export type ThreeCardOption = {
  pair: [number, number]
  cards: [SeotdaCard, SeotdaCard]
  eval: SeotdaHandEval
}

export function evaluate3CardCombos(cards: readonly [SeotdaCard, SeotdaCard, SeotdaCard]): [ThreeCardOption, ThreeCardOption, ThreeCardOption] {
  const pairs: readonly [number, number][] = [[0, 1], [0, 2], [1, 2]]
  return pairs.map(([i, j]) => ({
    pair: [i, j] as [number, number],
    cards: [cards[i]!, cards[j]!] as [SeotdaCard, SeotdaCard],
    eval: evaluateSeotdaHand(cards[i]!, cards[j]!),
  })) as [ThreeCardOption, ThreeCardOption, ThreeCardOption]
}

// Picks the strongest 2-card combination out of 3 cards; optionally favors special trap/rematch hands when base is weak.
export function bestPairFrom3(
  cards: readonly [SeotdaCard, SeotdaCard, SeotdaCard],
  considerSpecial = false,
): ThreeCardOption {
  const options = evaluate3CardCombos(cards)
  let best = options[0]
  for (const opt of options) {
    if (opt.eval.baseRank > best.eval.baseRank) best = opt
  }
  if (considerSpecial && best.eval.baseRank <= 5) {
    const trap = options.find(o => o.eval.special === 'ddangjabi' || o.eval.special === 'amhaeng')
    if (trap) return trap
    const gusa = options.find(o => o.eval.special === 'meong_gusa' || o.eval.special === 'gusa')
    if (gusa && best.eval.baseRank <= 4) return gusa
  }
  return best
}

// Normalized 0..1 hand strength for Bayesian range weighting & online opponent observation.
export function seotdaStrength01(ev: SeotdaHandEval): number {
  if (ev.baseRank === RANK_38_GWANG) return 1.0
  if (ev.baseRank === RANK_13_18_GWANG) return 0.96
  if (ev.baseRank >= RANK_1_DDAENG && ev.baseRank <= RANK_JANG_DDAENG) {
    return 0.76 + ((ev.baseRank - RANK_1_DDAENG) / 9) * 0.16
  }
  if (ev.baseRank >= RANK_SERYUK && ev.baseRank <= RANK_ALLI) {
    return 0.56 + ((ev.baseRank - RANK_SERYUK) / 5) * 0.14
  }
  // Special hands carry tactical value above their raw kkeut value.
  if (ev.special === 'ddangjabi' || ev.special === 'meong_gusa') return 0.52
  if (ev.special === 'amhaeng' || ev.special === 'gusa') return 0.42
  return 0.05 + (ev.baseRank / 9) * 0.44
}

export type ShowdownEntry = {
  seat: SeatId
  hand: [SeotdaCard, SeotdaCard]
}

export type GusaTrigger = {
  seat: SeatId
  kind: 'meong_gusa' | 'gusa'
  comparedMaxRank: number
}

export type ShowdownOutcome =
  | {
      outcome: 'winner'
      winners: SeatId[]
      reason: 'amhaeng' | 'ddangjabi' | 'rank'
      winningRank: number
      evals: Record<number, SeotdaHandEval>
    }
  | {
      outcome: 'rematch'
      reason: 'meong_gusa' | 'gusa' | 'tie'
      triggers: GusaTrigger[]
      tiedSeats: SeatId[]
      comparedRank: number
      evals: Record<number, SeotdaHandEval>
    }
  | {
      outcome: 'split'
      winners: SeatId[]
      reason: 'tie_limit'
      winningRank: number
      evals: Record<number, SeotdaHandEval>
    }

export function resolveSeotdaShowdown(
  entries: readonly ShowdownEntry[],
  rematchCount: number,
  maxRematches = SEOTDA_CONFIG.maxRematches,
): ShowdownOutcome {
  if (entries.length === 0) throw new Error('Showdown requires at least one surviving entry')
  const evals: Record<number, SeotdaHandEval> = {}
  for (const e of entries) {
    evals[e.seat] = evaluateSeotdaHand(e.hand[0], e.hand[1])
  }

  if (entries.length === 1) {
    const only = entries[0]!
    return {
      outcome: 'winner',
      winners: [only.seat],
      reason: 'rank',
      winningRank: evals[only.seat]!.baseRank,
      evals,
    }
  }

  let maxBase = -1
  for (const e of entries) {
    const r = evals[e.seat]!.baseRank
    if (r > maxBase) maxBase = r
  }

  // 1. Special victories take precedence over gusa rematches (active even at rematch limit).
  if (maxBase === RANK_13_18_GWANG) {
    const amhaeng = entries.filter(e => evals[e.seat]!.special === 'amhaeng').map(e => e.seat)
    if (amhaeng.length > 0) {
      return { outcome: 'winner', winners: amhaeng, reason: 'amhaeng', winningRank: RANK_13_18_GWANG, evals }
    }
  }
  if (maxBase >= RANK_1_DDAENG && maxBase <= RANK_9_DDAENG) {
    const ddangjabi = entries.filter(e => evals[e.seat]!.special === 'ddangjabi').map(e => e.seat)
    if (ddangjabi.length > 0) {
      return { outcome: 'winner', winners: ddangjabi, reason: 'ddangjabi', winningRank: maxBase, evals }
    }
  }

  // 2. Gusa rematches (disabled once rematchCount >= maxRematches -> treated as basic 3-kkeut).
  if (rematchCount < maxRematches) {
    const triggers: GusaTrigger[] = []
    for (const e of entries) {
      const sp = evals[e.seat]!.special
      if (sp !== 'meong_gusa' && sp !== 'gusa') continue
      let otherMax = -1
      for (const other of entries) {
        if (other.seat === e.seat) continue
        const r = evals[other.seat]!.baseRank
        if (r > otherMax) otherMax = r
      }
      if (sp === 'meong_gusa' && otherMax <= RANK_9_DDAENG) {
        triggers.push({ seat: e.seat, kind: 'meong_gusa', comparedMaxRank: otherMax })
      } else if (sp === 'gusa' && otherMax <= RANK_ALLI) {
        triggers.push({ seat: e.seat, kind: 'gusa', comparedMaxRank: otherMax })
      }
    }
    if (triggers.length > 0) {
      const hasMeong = triggers.some(t => t.kind === 'meong_gusa')
      const comparedRank = Math.max(...triggers.map(t => t.comparedMaxRank))
      return {
        outcome: 'rematch',
        reason: hasMeong ? 'meong_gusa' : 'gusa',
        triggers,
        tiedSeats: [],
        comparedRank,
        evals,
      }
    }
  }

  // 3. Basic rank comparison.
  const topSeats = entries.filter(e => evals[e.seat]!.baseRank === maxBase).map(e => e.seat)
  if (topSeats.length === 1) {
    return { outcome: 'winner', winners: topSeats, reason: 'rank', winningRank: maxBase, evals }
  }
  if (rematchCount < maxRematches) {
    return {
      outcome: 'rematch',
      reason: 'tie',
      triggers: [],
      tiedSeats: topSeats,
      comparedRank: maxBase,
      evals,
    }
  }
  return { outcome: 'split', winners: topSeats, reason: 'tie_limit', winningRank: maxBase, evals }
}

// Equal integer split; odd remainder chips go +1 clockwise from leadSeat among winners.
export function distributePot(pot: number, winners: readonly SeatId[], leadSeat: SeatId): Record<SeatId, number> {
  const shares: Record<SeatId, number> = { 0: 0, 1: 0, 2: 0, 3: 0 }
  if (winners.length === 0 || pot <= 0) return shares
  const base = Math.floor(pot / winners.length)
  let rem = pot % winners.length
  const ordered = [0, 1, 2, 3]
    .map(offset => ((leadSeat + offset) % 4) as SeatId)
    .filter(s => winners.includes(s))
  for (const s of ordered) {
    shares[s] = base + (rem > 0 ? 1 : 0)
    if (rem > 0) rem--
  }
  return shares
}
