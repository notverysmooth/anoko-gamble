import { DECK_COUNT, rankValue, type Card, type PlayerDecision, type PlayerMove } from './blackjackEngine'

export type DecisionSnapshot = PlayerDecision & {
  player: Card['rank'][]
  dealerUp: Card['rank']
}
export type MoveValues = Record<Exclude<PlayerMove, 'DOUBLE'>, number> & { DOUBLE?: number }
export type DecisionReview = {
  index: number
  snapshot: DecisionSnapshot
  values: MoveValues
  best: PlayerMove
  gap: number
}

export const CLOSE_CALL = 0.01 // Fraction of the initial wager.

const values = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const
type Value = typeof values[number]
const fullShoe = [0, ...Array<number>(9).fill(DECK_COUNT * 4), DECK_COUNT * 16]
// Pad the lower nine counts so only the leading ten-value count can exceed the radix.
const weights = fullShoe.map((_, index) => (DECK_COUNT * 4 + 1) ** (index - 1))
const terminalDealer = Array.from({ length: 6 }, (_, i) =>
  Array.from({ length: 6 }, (_, j) => i === j ? 1 : 0))

// Encode the total and whether an ace currently counts as 11.
function addCard(hand: number, value: Value) {
  let total = (hand >> 1) + value
  let soft = hand & 1
  if (value === 1 && !soft && total <= 11) {
    total += 10
    soft = 1
  } else if (soft && total > 21) {
    total -= 10
    soft = 0
  }
  return total * 2 + soft
}

const nextHand = Array.from({ length: 44 }, (_, hand) => values.map(value => addCard(hand, value)))
const afterDraw = (hand: number, value: Value) => nextHand[hand]![value - 1]!

export function evaluateDecision(snapshot: DecisionSnapshot): MoveValues {
  const { player, dealerUp, canDouble } = snapshot
  const up = rankValue(dealerUp)
  const forbiddenHole = up === 1 ? 10 : up === 10 ? 1 : 0
  const unseen = [...fullShoe]
  unseen[up]!--
  let playerHand = 0
  for (const rank of player) {
    const value = rankValue(rank)
    unseen[value]!--
    playerHand = afterDraw(playerHand, value)
  }
  const remaining = DECK_COUNT * 52 - player.length - 1
  const initialKey = values.reduce((key, value) => key + unseen[value]! * weights[value]!, 0)

  const dealerCache = Array.from({ length: 34 }, () => new Map<number, readonly number[]>())
  const playerCache = new Map<number, number>()
  const dealerStart = afterDraw(0, up)

  function dealerOutcomes(hand: number, count: number, key: number): readonly number[] {
    const total = hand >> 1
    if (total >= 17) return terminalDealer[Math.min(total - 17, 5)]!
    const cache = dealerCache[hand]!
    const saved = cache.get(key)
    if (saved) return saved

    const outcomes = [0, 0, 0, 0, 0, 0]
    for (const value of values) {
      const copies = unseen[value]!
      if (!copies) continue
      unseen[value] = copies - 1
      const next = dealerOutcomes(afterDraw(hand, value), count - 1, key - weights[value]!)
      unseen[value] = copies
      for (let i = 0; i < 6; i++) outcomes[i]! += copies * next[i]!
    }
    for (let i = 0; i < 6; i++) outcomes[i]! /= count
    cache.set(key, outcomes)
    return outcomes
  }

  function stand(total: number, count: number, key: number) {
    let result = 0
    const eligible = count - unseen[forbiddenHole]!
    for (const hole of values) {
      const copies = unseen[hole]!
      if (hole === forbiddenHole || !copies) continue
      unseen[hole] = copies - 1
      const outcomes = dealerOutcomes(afterDraw(dealerStart, hole), count - 1, key - weights[hole]!)
      unseen[hole] = copies
      let net = outcomes[5]! // A dealer bust pays +1.
      for (let i = 0; i < 5; i++) net += Math.sign(total - (17 + i)) * outcomes[i]!
      result += copies * net
    }
    return result / eligible
  }

  function draw(hand: number, count: number, key: number, double: boolean) {
    let result = 0
    const eligible = count - unseen[forbiddenHole]!
    for (const value of values) {
      const copies = unseen[value]!
      if (!copies) continue
      // One unseen card is the hole card. The peek restricts only that slot.
      const weight = value === forbiddenHole ? copies : copies - copies / eligible
      const next = afterDraw(hand, value)
      const total = next >> 1
      const nextKey = key - weights[value]!
      unseen[value] = copies - 1
      if (total > 21) result -= weight
      else if (double || total === 21) result += weight * stand(total, count - 1, nextKey)
      else result += weight * bestAfterHit(next, count - 1, nextKey)
      unseen[value] = copies
    }
    return result / (count - 1) * (double ? 2 : 1)
  }

  function bestAfterHit(hand: number, count: number, key: number): number {
    // Within a decision, the cards removed from the shoe uniquely determine the player hand.
    const saved = playerCache.get(key)
    if (saved !== undefined) return saved
    const best = Math.max(stand(hand >> 1, count, key), draw(hand, count, key, false))
    playerCache.set(key, best)
    return best
  }

  return {
    STAND: stand(playerHand >> 1, remaining, initialKey),
    HIT: draw(playerHand, remaining, initialKey, false),
    ...(canDouble ? { DOUBLE: draw(playerHand, remaining, initialKey, true) } : {}),
  }
}

const moves = ['STAND', 'HIT', 'DOUBLE'] as const

export function reviewDecisions(snapshots: DecisionSnapshot[]): DecisionReview | null {
  let review: DecisionReview | null = null
  for (const [index, snapshot] of snapshots.entries()) {
    const values = evaluateDecision(snapshot)
    const playedValue = values[snapshot.action]
    if (playedValue === undefined) continue
    let best: PlayerMove = snapshot.action
    for (const move of moves) {
      if ((values[move] ?? -Infinity) > values[best]!) best = move
    }
    const gap = values[best]! - playedValue
    if (!review || gap > review.gap) review = { index, snapshot, values, best, gap }
  }
  return review
}
