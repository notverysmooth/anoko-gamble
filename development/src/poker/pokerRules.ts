export const POKER_PAYTABLE_VERSION = 'poker-job-9-6-800-v1'

export const POKER_RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'] as const
export const POKER_SUITS = ['♠', '♥', '♣', '♦'] as const

export type PokerRank = typeof POKER_RANKS[number]
export type PokerSuit = typeof POKER_SUITS[number]
export type PokerCard = { readonly id: number; readonly rank: PokerRank; readonly suit: PokerSuit }

export const POKER_DECK: readonly PokerCard[] = POKER_SUITS.flatMap((suit, s) =>
  POKER_RANKS.map((rank, r) => ({ id: s * 13 + r, suit, rank })))

export const POKER_HAND_CODES = [
  'nothing',
  'jacks_or_better',
  'two_pair',
  'three_of_a_kind',
  'straight',
  'flush',
  'full_house',
  'four_of_a_kind',
  'straight_flush',
  'royal_flush',
] as const

export type PokerHandKind = typeof POKER_HAND_CODES[number]

export const POKER_HAND_NAMES: Record<PokerHandKind, string> = {
  royal_flush: '로열 플러시',
  straight_flush: '스트레이트 플러시',
  four_of_a_kind: '포카드',
  full_house: '풀하우스',
  flush: '플러시',
  straight: '스트레이트',
  three_of_a_kind: '트리플',
  two_pair: '투페어',
  jacks_or_better: 'J 이상 원페어',
  nothing: '노페어',
}

// Total return multiplier per 1 chip bet (inclusive of original bet).
export const POKER_PAYTABLES = {
  [POKER_PAYTABLE_VERSION]: {
    royal_flush: 800,
    straight_flush: 50,
    four_of_a_kind: 25,
    full_house: 9,
    flush: 6,
    straight: 4,
    three_of_a_kind: 3,
    two_pair: 2,
    jacks_or_better: 1,
    nothing: 0,
  },
} as const satisfies Record<string, Record<PokerHandKind, number>>

export type PokerPaytableVersion = keyof typeof POKER_PAYTABLES

export const POKER_CONFIG = {
  paytableVersion: POKER_PAYTABLE_VERSION as PokerPaytableVersion,
  minBet: 10,
  betOptions: [10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000] as readonly number[],
} as const

// Precomputed lookup tables for allocation-free O(1) 5-card evaluation.
const CARD_RANK = new Uint8Array(52)
const CARD_SUIT = new Uint8Array(52)
const CARD_BIT = new Uint16Array(52)
for (let id = 0; id < 52; id++) {
  CARD_SUIT[id] = (id / 13) | 0
  const r = id % 13
  CARD_RANK[id] = r
  CARD_BIT[id] = 1 << r
}

const MASK_UNIQUE = new Uint8Array(8192)
const MASK_STRAIGHT = new Uint8Array(8192)
for (let m = 0; m < 8192; m++) {
  let c = 0
  let x = m
  while (x) {
    x &= x - 1
    c++
  }
  MASK_UNIQUE[m] = c
}
// Wheel straight A-2-3-4-5: bits 12,0,1,2,3 = 0x100f
MASK_STRAIGHT[0x100f] = 1
// Normal straights 2..6 up to 9..K
for (let shift = 0; shift <= 7; shift++) {
  MASK_STRAIGHT[0x1f << shift] = 1
}
// Royal straight 10-J-Q-K-A: bits 8,9,10,11,12 = 0x1f00
MASK_STRAIGHT[0x1f00] = 2

const JACKS_OR_BETTER_MASK = 0x1e00 // J(9), Q(10), K(11), A(12)

// Returns index into POKER_HAND_CODES (0..9).
export function evaluatePokerIds(a: number, b: number, c: number, d: number, e: number): number {
  const ba = CARD_BIT[a]!
  const bb = CARD_BIT[b]!
  const bc = CARD_BIT[c]!
  const bd = CARD_BIT[d]!
  const be = CARD_BIT[e]!
  const mask = ba | bb | bc | bd | be
  const unique = MASK_UNIQUE[mask]!

  if (unique === 5) {
    const s0 = CARD_SUIT[a]!
    const flush = s0 === CARD_SUIT[b]! && s0 === CARD_SUIT[c]! && s0 === CARD_SUIT[d]! && s0 === CARD_SUIT[e]!
    const st = MASK_STRAIGHT[mask]!
    if (flush) return st === 2 ? 9 : st === 1 ? 8 : 5
    return st > 0 ? 4 : 0
  }

  const xor = ba ^ bb ^ bc ^ bd ^ be
  if (unique === 4) {
    // Exactly one pair: (mask ^ xor) isolates the paired rank bit.
    return ((mask ^ xor) & JACKS_OR_BETTER_MASK) !== 0 ? 1 : 0
  }
  if (unique === 3) {
    // 3+1+1 leaves all 3 distinct ranks in xor; 2+2+1 leaves only 1 singleton.
    return xor === mask ? 3 : 2
  }
  // unique === 2: either 4+1 (four of a kind) or 3+2 (full house).
  const r0 = CARD_RANK[a]!
  const count0 = 1
    + (CARD_RANK[b]! === r0 ? 1 : 0)
    + (CARD_RANK[c]! === r0 ? 1 : 0)
    + (CARD_RANK[d]! === r0 ? 1 : 0)
    + (CARD_RANK[e]! === r0 ? 1 : 0)
  return count0 === 1 || count0 === 4 ? 7 : 6
}

export function paytableArray(version: PokerPaytableVersion = POKER_PAYTABLE_VERSION): Uint16Array {
  const table = POKER_PAYTABLES[version]
  const arr = new Uint16Array(10)
  for (let i = 0; i < 10; i++) {
    arr[i] = table[POKER_HAND_CODES[i]!]
  }
  return arr
}

export type PokerHandEval = {
  kind: PokerHandKind
  name: string
  multiplier: number
}

export function evaluatePokerHand(
  hand: readonly [PokerCard, PokerCard, PokerCard, PokerCard, PokerCard],
  version: PokerPaytableVersion = POKER_PAYTABLE_VERSION,
): PokerHandEval {
  const idx = evaluatePokerIds(hand[0].id, hand[1].id, hand[2].id, hand[3].id, hand[4].id)
  const kind = POKER_HAND_CODES[idx]!
  return {
    kind,
    name: POKER_HAND_NAMES[kind],
    multiplier: POKER_PAYTABLES[version][kind],
  }
}

export function isPaytableVersion(v: unknown): v is PokerPaytableVersion {
  return typeof v === 'string' && Object.hasOwn(POKER_PAYTABLES, v)
}
