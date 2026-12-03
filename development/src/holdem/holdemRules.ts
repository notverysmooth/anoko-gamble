import type { NpcPersona } from '../ai/adaptiveAi'
import { POKER_DECK, POKER_RANKS, type PokerCard } from '../poker/pokerRules'
import { SEOTDA_SEATS, type SeatId, type SeatRole } from '../seotda/seotdaRules'

export { POKER_DECK, SEOTDA_SEATS }
export type { NpcPersona, PokerCard, SeatId, SeatRole }

export const HOLDEM_RULES_VERSION = 'holdem-watcher-v1'

export const HOLDEM_CONFIG = {
  rulesVersion: HOLDEM_RULES_VERSION,
  bbOptions: [10, 20, 50, 100, 200, 500, 1000, 2000, 5000] as readonly number[],
  stackMultiplier: 10, // 10 BB equal per-hand cap across Preflop/Flop/Turn/River
  maxRaisesPerStreet: 2,
  npcSamples: 220,
  npcDelayMs: { min: 260, max: 620 },
  personas: {
    anoko: { callMargin: 0.02, raiseThreshold: 0.58, bluffRate: 0.08 },
    timid: { callMargin: 0.11, raiseThreshold: 0.72, bluffRate: 0.02 },
    bluff: { callMargin: -0.02, raiseThreshold: 0.47, bluffRate: 0.16 },
  } as const,
} as const

export type HoldemCategory = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9

export const HOLDEM_CATEGORY_NAMES: Record<HoldemCategory, string> = {
  0: '하이카드',
  1: '원페어',
  2: '투페어',
  3: '트리플',
  4: '스트레이트',
  5: '플러시',
  6: '풀하우스',
  7: '포카드',
  8: '스트레이트 플러시',
  9: '로열 플러시',
}

export type HoldemEval = {
  score: number
  category: HoldemCategory
  name: string
  detail: string
  bestCardIds: number[]
}

const RANK_LABELS = POKER_RANKS // 0='2' .. 12='A'

// Precomputed 5-card straight high rank (0 if not straight; 3 for A-2-3-4-5 wheel; 12 for 10-J-Q-K-A).
const STRAIGHT_HIGH = new Uint8Array(8192)
STRAIGHT_HIGH[0x100f] = 3 // 5-high wheel straight (rank index 3 = '5')
for (let shift = 0; shift <= 8; shift++) {
  STRAIGHT_HIGH[0x1f << shift] = shift + 4
}

// Allocation-free exact tie-breaking score for 5 card IDs (0..51).
export function scoreHoldem5Ids(a: number, b: number, c: number, d: number, e: number): number {
  const r0 = a % 13, r1 = b % 13, r2 = c % 13, r3 = d % 13, r4 = e % 13
  const s0 = (a / 13) | 0
  const flush = s0 === ((b / 13) | 0) && s0 === ((c / 13) | 0) && s0 === ((d / 13) | 0) && s0 === ((e / 13) | 0)
  const mask = (1 << r0) | (1 << r1) | (1 << r2) | (1 << r3) | (1 << r4)
  const stHigh = STRAIGHT_HIGH[mask]!

  // Fast path: 5 distinct ranks (straight flush, flush, straight, high card)
  if (stHigh > 0) {
    if (flush) {
      const cat = stHigh === 12 ? 9 : 8
      return (cat << 20) | (stHigh << 16)
    }
    return (4 << 20) | (stHigh << 16)
  }

  // Count rank multiplicities without allocating arrays using a tiny bit-packed count.
  // Since only 5 cards exist, count each of the 5 ranks directly.
  const rs = [r0, r1, r2, r3, r4]
  // Sort 5 numbers descending (unrolled insertion sort).
  for (let i = 1; i < 5; i++) {
    const v = rs[i]!
    let j = i - 1
    while (j >= 0 && rs[j]! < v) {
      rs[j + 1] = rs[j]!
      j--
    }
    rs[j + 1] = v
  }

  const x0 = rs[0]!, x1 = rs[1]!, x2 = rs[2]!, x3 = rs[3]!, x4 = rs[4]!
  if (x0 !== x1 && x1 !== x2 && x2 !== x3 && x3 !== x4) {
    const cat = flush ? 5 : 0
    return (cat << 20) | (x0 << 16) | (x1 << 12) | (x2 << 8) | (x3 << 4) | x4
  }

  // Four of a kind
  if (x0 === x3) return (7 << 20) | (x0 << 16) | (x4 << 12)
  if (x1 === x4) return (7 << 20) | (x1 << 16) | (x0 << 12)

  // Full house
  if (x0 === x2 && x3 === x4) return (6 << 20) | (x0 << 16) | (x3 << 12)
  if (x0 === x1 && x2 === x4) return (6 << 20) | (x2 << 16) | (x0 << 12)

  // Flush cannot have pairs/trips in single 52-card deck, so check Trips / Two Pair / One Pair.
  if (x0 === x2) return (3 << 20) | (x0 << 16) | (x3 << 12) | (x4 << 8)
  if (x1 === x3) return (3 << 20) | (x1 << 16) | (x0 << 12) | (x4 << 8)
  if (x2 === x4) return (3 << 20) | (x2 << 16) | (x0 << 12) | (x1 << 8)

  // Two pair
  if (x0 === x1 && x2 === x3) return (2 << 20) | (x0 << 16) | (x2 << 12) | (x4 << 8)
  if (x0 === x1 && x3 === x4) return (2 << 20) | (x0 << 16) | (x3 << 12) | (x2 << 8)
  if (x1 === x2 && x3 === x4) return (2 << 20) | (x1 << 16) | (x3 << 12) | (x0 << 8)

  // One pair
  if (x0 === x1) return (1 << 20) | (x0 << 16) | (x2 << 12) | (x3 << 8) | (x4 << 4)
  if (x1 === x2) return (1 << 20) | (x1 << 16) | (x0 << 12) | (x3 << 8) | (x4 << 4)
  if (x2 === x3) return (1 << 20) | (x2 << 16) | (x0 << 12) | (x1 << 8) | (x4 << 4)
  return (1 << 20) | (x3 << 16) | (x0 << 12) | (x1 << 8) | (x2 << 4)
}

// Fast best-5-of-N score (N = 5, 6, or 7) for Monte Carlo rollouts.
export function bestHoldemScoreIds(ids: readonly number[]): number {
  const n = ids.length
  if (n === 5) return scoreHoldem5Ids(ids[0]!, ids[1]!, ids[2]!, ids[3]!, ids[4]!)
  let best = -1
  for (let a = 0; a < n - 4; a++) {
    const ca = ids[a]!
    for (let b = a + 1; b < n - 3; b++) {
      const cb = ids[b]!
      for (let c = b + 1; c < n - 2; c++) {
        const cc = ids[c]!
        for (let d = c + 1; d < n - 1; d++) {
          const cd = ids[d]!
          for (let e = d + 1; e < n; e++) {
            const sc = scoreHoldem5Ids(ca, cb, cc, cd, ids[e]!)
            if (sc > best) best = sc
          }
        }
      }
    }
  }
  return best
}

export function formatHoldemDetail(score: number): { category: HoldemCategory; name: string; detail: string } {
  const category = (score >>> 20) as HoldemCategory
  const name = HOLDEM_CATEGORY_NAMES[category]
  const r0 = RANK_LABELS[(score >>> 16) & 0xf] ?? ''
  const r1 = RANK_LABELS[(score >>> 12) & 0xf] ?? ''
  switch (category) {
    case 9: return { category, name, detail: '로열 플러시' }
    case 8: return { category, name, detail: `${r0} 하이 스트레이트 플러시` }
    case 7: return { category, name, detail: `${r0} 포카드` }
    case 6: return { category, name, detail: `${r0}·${r1} 풀하우스` }
    case 5: return { category, name, detail: `${r0} 하이 플러시` }
    case 4: return { category, name, detail: `${r0} 하이 스트레이트` }
    case 3: return { category, name, detail: `${r0} 트리플` }
    case 2: return { category, name, detail: `${r0}·${r1} 투페어` }
    case 1: return { category, name, detail: `${r0} 원페어` }
    default: return { category, name, detail: `${r0} 하이` }
  }
}

// Evaluates 2..7 cards (for 2 hole cards preflop, describes pocket pair / high card; for 5..7 cards, exact best 5).
export function evaluateHoldemCards(cards: readonly PokerCard[]): HoldemEval {
  if (cards.length < 5) {
    if (cards.length === 2) {
      const r0 = cards[0]!.id % 13
      const r1 = cards[1]!.id % 13
      const hi = Math.max(r0, r1)
      const lo = Math.min(r0, r1)
      if (r0 === r1) {
        const score = (1 << 20) | (hi << 16)
        return { score, category: 1, name: '원페어', detail: `${RANK_LABELS[hi]} 포켓 페어`, bestCardIds: cards.map(c => c.id) }
      }
      const suited = Math.floor(cards[0]!.id / 13) === Math.floor(cards[1]!.id / 13)
      const score = (hi << 16) | (lo << 12)
      return {
        score,
        category: 0,
        name: '하이카드',
        detail: `${RANK_LABELS[hi]}·${RANK_LABELS[lo]}${suited ? ' 수딧' : ''}`,
        bestCardIds: cards.map(c => c.id),
      }
    }
    return { score: 0, category: 0, name: '하이카드', detail: '하이카드', bestCardIds: [] }
  }

  const ids = cards.map(c => c.id)
  const n = ids.length
  let best = -1
  let bestIds: number[] = []
  for (let a = 0; a < n - 4; a++) {
    for (let b = a + 1; b < n - 3; b++) {
      for (let c = b + 1; c < n - 2; c++) {
        for (let d = c + 1; d < n - 1; d++) {
          for (let e = d + 1; e < n; e++) {
            const sc = scoreHoldem5Ids(ids[a]!, ids[b]!, ids[c]!, ids[d]!, ids[e]!)
            if (sc > best) {
              best = sc
              bestIds = [ids[a]!, ids[b]!, ids[c]!, ids[d]!, ids[e]!]
            }
          }
        }
      }
    }
  }
  const info = formatHoldemDetail(best)
  return { score: best, ...info, bestCardIds: bestIds }
}

// Smooth 0..1 strength indicator for Bayesian range weighting & online opponent bluff detection.
export function holdemStrength01(score: number): number {
  const cat = (score >>> 20) as HoldemCategory
  const top = (score >>> 16) & 0xf
  const frac = top / 12
  switch (cat) {
    case 0: return 0.08 + frac * 0.18
    case 1: return 0.30 + frac * 0.24
    case 2: return 0.58 + frac * 0.12
    case 3: return 0.72 + frac * 0.08
    case 4: return 0.81 + frac * 0.05
    case 5: return 0.87 + frac * 0.04
    case 6: return 0.92 + frac * 0.03
    case 7: return 0.96 + frac * 0.02
    case 8: return 0.985 + frac * 0.01
    default: return 1.0
  }
}

export function distributeHoldemPot(pot: number, winners: readonly SeatId[], firstLeftOfDealer: SeatId): Record<SeatId, number> {
  const shares: Record<SeatId, number> = { 0: 0, 1: 0, 2: 0, 3: 0 }
  if (winners.length === 0 || pot <= 0) return shares
  const base = Math.floor(pot / winners.length)
  let rem = pot % winners.length
  const ordered = [0, 1, 2, 3]
    .map(offset => ((firstLeftOfDealer + offset) % 4) as SeatId)
    .filter(s => winners.includes(s))
  for (const s of ordered) {
    shares[s] = base + (rem > 0 ? 1 : 0)
    if (rem > 0) rem--
  }
  return shares
}
