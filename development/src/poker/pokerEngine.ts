import {
  evaluatePokerHand,
  POKER_CONFIG,
  POKER_DECK,
  type PokerCard,
  type PokerHandKind,
  type PokerPaytableVersion,
} from './pokerRules'
import type { MobOutfit } from '../mob/mobWardrobe'

export type PokerPhase = 'HOLD' | 'SETTLED'

export type PokerFive = [PokerCard, PokerCard, PokerCard, PokerCard, PokerCard]

export type PokerRound = {
  id: string
  paytableVersion: PokerPaytableVersion
  phase: PokerPhase
  bet: number
  initialHand: PokerFive
  hand: PokerFive
  holdMask: number // 0..31 bitmask (bit i = keep card i)
  deck: PokerCard[]
  cursor: number
  handKind: PokerHandKind | null
  handName: string | null
  multiplier: number
  payout: number
  net: number
  settledAt: number | null
  playerName?: string
  playerOutfit?: MobOutfit
}

export type PokerSummary = {
  id: string
  paytableVersion: PokerPaytableVersion
  bet: number
  holdMask: number
  handKind: PokerHandKind
  handName: string
  multiplier: number
  payout: number
  net: number
  settledAt: number
}

export type PokerStats = {
  played: number
  wins: number // payout > bet
  pushes: number // payout === bet (e.g. Jacks or Better)
  losses: number // payout === 0
  royalFlushes: number
  bestPayout: number
}

export type PokerSection = {
  round: PokerRound | null
  stats: PokerStats
  recentRounds: PokerSummary[]
}

export function defaultPokerSection(): PokerSection {
  return {
    round: null,
    stats: { played: 0, wins: 0, pushes: 0, losses: 0, royalFlushes: 0, bestPayout: 0 },
    recentRounds: [],
  }
}

export function validPokerBet(bet: number, wallet: number, betCap: number): boolean {
  return Number.isInteger(bet) && bet >= POKER_CONFIG.minBet && bet % POKER_CONFIG.minBet === 0 && bet <= wallet && bet <= betCap
}

export function validHoldMask(mask: unknown): mask is number {
  return typeof mask === 'number' && Number.isInteger(mask) && mask >= 0 && mask <= 31
}

export function shufflePokerDeck(random = Math.random): PokerCard[] {
  const deck = [...POKER_DECK]
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const tmp = deck[i]!
    deck[i] = deck[j]!
    deck[j] = tmp
  }
  return deck
}

export function startPokerRound(
  id: string,
  bet: number,
  shuffle: () => PokerCard[] = shufflePokerDeck,
  paytableVersion: PokerPaytableVersion = POKER_CONFIG.paytableVersion,
): { round: PokerRound; walletDelta: number } {
  const deck = shuffle()
  const initialHand: PokerFive = [deck[0]!, deck[1]!, deck[2]!, deck[3]!, deck[4]!]
  const round: PokerRound = {
    id,
    paytableVersion,
    phase: 'HOLD',
    bet,
    initialHand,
    hand: [...initialHand] as PokerFive,
    holdMask: 0,
    deck,
    cursor: 5,
    handKind: null,
    handName: null,
    multiplier: 0,
    payout: 0,
    net: 0,
    settledAt: null,
  }
  return { round, walletDelta: -bet }
}

export function drawPokerRound(
  section: PokerSection,
  holdMask: number,
  now: number,
): { applied: boolean; walletDelta: number } {
  const round = section.round
  if (!round || round.phase !== 'HOLD' || !validHoldMask(holdMask)) {
    return { applied: false, walletDelta: 0 }
  }
  round.holdMask = holdMask
  const nextHand: PokerFive = [...round.initialHand] as PokerFive
  let cursor = round.cursor
  for (let i = 0; i < 5; i++) {
    if ((holdMask & (1 << i)) === 0) {
      const replacement = round.deck[cursor++]
      if (!replacement) throw new Error('Poker deck exhausted')
      nextHand[i] = replacement
    }
  }
  round.hand = nextHand
  round.cursor = cursor

  const result = evaluatePokerHand(nextHand, round.paytableVersion)
  const payout = round.bet * result.multiplier
  const net = payout - round.bet

  round.phase = 'SETTLED'
  round.handKind = result.kind
  round.handName = result.name
  round.multiplier = result.multiplier
  round.payout = payout
  round.net = net
  round.settledAt = now

  section.stats.played++
  if (payout > round.bet) section.stats.wins++
  else if (payout === round.bet) section.stats.pushes++
  else section.stats.losses++
  if (result.kind === 'royal_flush') section.stats.royalFlushes++
  if (payout > section.stats.bestPayout) section.stats.bestPayout = payout

  section.recentRounds = [
    ...section.recentRounds.slice(-99),
    {
      id: round.id,
      paytableVersion: round.paytableVersion,
      bet: round.bet,
      holdMask,
      handKind: result.kind,
      handName: result.name,
      multiplier: result.multiplier,
      payout,
      net,
      settledAt: now,
    },
  ]

  return { applied: true, walletDelta: payout }
}
