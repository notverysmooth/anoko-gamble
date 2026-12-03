import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  evaluatePokerHand,
  evaluatePokerIds,
  POKER_DECK,
  POKER_HAND_CODES,
} from './modules/poker/pokerRules.mjs'
import {
  defaultPokerSection,
  drawPokerRound,
  startPokerRound,
} from './modules/poker/pokerEngine.mjs'
import { evaluatePokerReview } from './modules/poker/pokerReview.mjs'

const card = (rank, suit) => {
  const found = POKER_DECK.find(c => c.rank === rank && c.suit === suit)
  assert(found, `Unknown card ${rank}${suit}`)
  return found
}

test('K01 exhaustive C(52,5) = 2,598,960 classification matches exact mathematical distribution', () => {
  const t0 = performance.now()
  const counts = new Int32Array(10)
  let total = 0
  for (let a = 0; a < 48; a++) {
    for (let b = a + 1; b < 49; b++) {
      for (let c = b + 1; c < 50; c++) {
        for (let d = c + 1; d < 51; d++) {
          for (let e = d + 1; e < 52; e++) {
            counts[evaluatePokerIds(a, b, c, d, e)]++
            total++
          }
        }
      }
    }
  }
  const elapsed = performance.now() - t0
  console.log(`  Evaluated all 2,598,960 5-card hands in ${elapsed.toFixed(1)} ms`)
  assert.equal(total, 2_598_960)
  const byKind = Object.fromEntries(POKER_HAND_CODES.map((k, i) => [k, counts[i]]))
  assert.deepEqual(byKind, {
    royal_flush: 4,
    straight_flush: 36,
    four_of_a_kind: 624,
    full_house: 3_744,
    flush: 5_108,
    straight: 10_200,
    three_of_a_kind: 54_912,
    two_pair: 123_552,
    jacks_or_better: 337_920,
    nothing: 2_062_860,
  })
})

test('K02 key hand checks: wheel straight, royal vs straight flush, 10 pair vs J pair', () => {
  assert.equal(evaluatePokerHand([card('A','♠'), card('2','♥'), card('3','♣'), card('4','♦'), card('5','♠')]).kind, 'straight')
  assert.equal(evaluatePokerHand([card('A','♠'), card('2','♠'), card('3','♠'), card('4','♠'), card('5','♠')]).kind, 'straight_flush')
  assert.equal(evaluatePokerHand([card('10','♥'), card('J','♥'), card('Q','♥'), card('K','♥'), card('A','♥')]).multiplier, 800)
  assert.equal(evaluatePokerHand([card('10','♠'), card('10','♥'), card('3','♣'), card('7','♦'), card('9','♠')]).multiplier, 0)
  assert.equal(evaluatePokerHand([card('J','♠'), card('J','♥'), card('3','♣'), card('7','♦'), card('9','♠')]).multiplier, 1)
})

test('K03 hold 0, 1, 4, 5 cards: 5-held draws 0 cards, no duplicates, initial 5 never re-dealt', () => {
  const fixedDeck = [
    card('A','♠'), card('K','♠'), card('Q','♠'), card('J','♠'), card('2','♣'),
    card('10','♠'), card('9','♥'), card('8','♦'), card('7','♣'), card('6','♠'),
    ...POKER_DECK.filter(c => ![
      'A♠','K♠','Q♠','J♠','2♣','10♠','9♥','8♦','7♣','6♠',
    ].includes(c.rank + c.suit)),
  ]
  assert.equal(fixedDeck.length, 52)

  // Hold 4 (mask 0b01111) -> draws 10♠ for Royal Flush (800x)!
  const sec4 = defaultPokerSection()
  sec4.round = startPokerRound('p4', 20, () => [...fixedDeck]).round
  const res4 = drawPokerRound(sec4, 0b01111, 10)
  assert.equal(res4.applied, true)
  assert.equal(sec4.round.cursor, 6)
  assert.equal(sec4.round.handKind, 'royal_flush')
  assert.equal(res4.walletDelta, 16000)
  assert.equal(sec4.round.net, 15980)

  // Hold 5 (mask 31) -> draws 0 cards
  const sec5 = defaultPokerSection()
  sec5.round = startPokerRound('p5', 20, () => [...fixedDeck]).round
  const res5 = drawPokerRound(sec5, 31, 11)
  assert.equal(res5.applied, true)
  assert.equal(sec5.round.cursor, 5)
  assert.deepEqual(sec5.round.hand, sec5.round.initialHand)

  // Hold 0 (mask 0) -> draws 5 new cards, disjoint from initial 5
  const sec0 = defaultPokerSection()
  sec0.round = startPokerRound('p0', 10, () => [...fixedDeck]).round
  drawPokerRound(sec0, 0, 12)
  assert.equal(sec0.round.cursor, 10)
  const initialIds = new Set(sec0.round.initialHand.map(c => c.id))
  assert(sec0.round.hand.every(c => !initialIds.has(c.id)))

  // Hold 1 (mask 1) -> draws 4 new cards
  const sec1 = defaultPokerSection()
  sec1.round = startPokerRound('p1', 10, () => [...fixedDeck]).round
  drawPokerRound(sec1, 1, 13)
  assert.equal(sec1.round.cursor, 9)
  assert.equal(sec1.round.hand[0].id, sec1.round.initialHand[0].id)
  assert.equal(new Set(sec1.round.hand.map(c => c.id)).size, 5)
})

test('K04 32-mask exhaustive review checks 2,598,960 total combos and matches hand-calculated EV', () => {
  const hand = [card('A','♠'), card('K','♠'), card('Q','♠'), card('J','♠'), card('2','♣')]
  const t0 = performance.now()
  const review = evaluatePokerReview(hand, 0b01111, 20)
  const elapsed = performance.now() - t0
  console.log(`  Full 32-mask 2,598,960-combo review finished in ${elapsed.toFixed(1)} ms`)
  assert.equal(review.totalCombosEvaluated, 2_598_960)
  assert.equal(review.masks.length, 32)
  assert.equal(review.isOptimal, true)
  assert.deepEqual(review.bestMasks, [0b01111])
  // Hand-calculated exact check for 4-to-Royal (mask 0b01111):
  // 1 Royal (800) + 8 Flushes (48) + 3 Straights (12) + 12 J+ pairs (12) = 872 / 47
  assert.equal(review.best.combos, 47)
  assert.equal(review.best.winCount, 24)
  assert.equal(review.best.totalReturnSum, 872)
  assert(Math.abs(review.best.evMultiplier - 872 / 47) < 1e-12)
  assert(Math.abs(review.best.evChips - (872 / 47) * 20) < 1e-10)

  // Joint-best tie check: 2♠ 7♥ 9♦ J♣ J♠ -> actually check symmetric 3-of-a-kind or pair:
  // A♠ 2♥ 2♦ 7♣ 9♠ -> holding 2♥+2♦ (mask 0b00110) vs holding A♠ alone? Better: 3♠ 5♥ 8♦ 10♣ K♠ vs symmetric
  // Exact tie example: 2♠ 2♥ 5♦ 9♣ 9♠ -> hold 2♠+2♥+9♣+9♠ (mask 0b11011) is unique,
  // whereas 4♠ 4♥ 4♦ 9♣ 9♠ (pat full house) unique; for exact tie: 2♠ 7♥ 7♦ J♣ J♠? No,
  // 2♠ 5♥ 8♦ J♣ J♠? Wait: K♠ Q♥ 7♦ 4♣ 2♠ -> holding K♠ (0b00001) vs Q♥ (0b00010)? Same suit symmetry:
  // K♠ Q♥ 7♦ 4♣ 2♥ -> check K♠ (0b00001) vs K♥ (0b00010) in K♠ K♥ 2♦ 5♣ 8♠? No, holding pair is best.
  // Exact tied-best: J♠ Q♥ 2♦ 5♣ 9♠ -> wait J♠+Q♥ offsuit is best (0b00011).
  // Exact tied-best: A♠ A♥ K♠ K♥ 2♦ -> unique.
  // Exact tied-best: J♠ 2♥ 5♦ 8♣ 10♠ vs 2♠ 5♥ 8♦ 10♣ J♥ -> try A♠ K♥ Q♦ 7♣ 2♠: holding A♠ K♥ Q♦ unique.
  // Exact tied-best: 2♠ 2♥ 7♦ 7♣ 9♠? Unique. What about 3♠ 7♥ 10♦ J♣ K♠?
  // Guaranteed mathematically identical pair of best masks: 7♠ 7♥ 7♦ 2♣ 2♠? No.
  // Guaranteed: J♠ Q♥ 8♦ 5♣ 2♣? No, Q♥+J♠.
  // Guaranteed: K♠ K♥ 9♦ 9♣ 5♠? Unique.
  // Guaranteed: 4♠ 5♥ 8♦ 9♣ 2♠ (all low, different suits except 4♠/2♠) -> discard all 5 (mask 0) unique.
  // Guaranteed: K♠ K♥ K♦ K♣ 2♠ (pat four of a kind!) -> holding all 4 K's (mask 0b01111) AND holding all 5 (mask 0b11111) BOTH pay 25 on 100% of draws!!
  const quads = [card('K','♠'), card('K','♥'), card('K','♦'), card('K','♣'), card('2','♠')]
  const quadReview = evaluatePokerReview(quads, 0b11111, 10)
  assert.deepEqual(quadReview.bestMasks, [0b01111, 0b11111])
  assert.equal(quadReview.isOptimal, true)
  assert.equal(quadReview.best.evMultiplier, 25)
  assert.equal(quadReview.best.winRate, 1)
})
