import test from 'node:test'
import assert from 'node:assert/strict'
import {
  bestPairFrom3,
  distributePot,
  evaluate3CardCombos,
  evaluateSeotdaHand,
  RANK_13_18_GWANG,
  RANK_38_GWANG,
  RANK_ALLI,
  RANK_JANG_DDAENG,
  resolveSeotdaShowdown,
  SEOTDA_BY_CODE,
  SEOTDA_DECK,
} from './modules/seotda/seotdaRules.mjs'
import {
  actionCost,
  allowedSeotdaActions,
  applySeotdaSeatAction,
  confirmSeotdaRematch,
  defaultSeotdaSection,
  fastForwardSeotda,
  selectSeotdaPair,
  startSeotdaRound,
  stepSeotdaNpc,
} from './modules/seotda/seotdaEngine.mjs'
import { decideSeotdaNpcAction } from './modules/seotda/seotdaAi.mjs'

const c = code => {
  const card = SEOTDA_BY_CODE.get(code)
  assert.ok(card, `Unknown card ${code}`)
  return card
}

test('S01 20-card deck composition and exhaustive 190-pair evaluation & order invariance', () => {
  assert.equal(SEOTDA_DECK.length, 20)
  assert.equal(SEOTDA_DECK.filter(x => x.kind === 'gwang').length, 3)
  assert.equal(SEOTDA_DECK.filter(x => x.kind === 'yeol').length, 8)
  assert.equal(SEOTDA_DECK.filter(x => x.kind === 'tti').length, 9)
  let pairs = 0
  for (let i = 0; i < SEOTDA_DECK.length; i++) {
    for (let j = i + 1; j < SEOTDA_DECK.length; j++) {
      pairs++
      const ab = evaluateSeotdaHand(SEOTDA_DECK[i], SEOTDA_DECK[j])
      const ba = evaluateSeotdaHand(SEOTDA_DECK[j], SEOTDA_DECK[i])
      assert.deepEqual(ab, ba)
    }
  }
  assert.equal(pairs, 190)
  assert.equal(evaluateSeotdaHand(c('3-gwang'), c('8-gwang')).baseRank, RANK_38_GWANG)
  assert.equal(evaluateSeotdaHand(c('1-gwang'), c('3-gwang')).baseRank, RANK_13_18_GWANG)
  assert.equal(evaluateSeotdaHand(c('1-gwang'), c('8-gwang')).baseRank, RANK_13_18_GWANG)
  assert.equal(evaluateSeotdaHand(c('10-yeol'), c('10-tti')).baseRank, RANK_JANG_DDAENG)
  assert.equal(evaluateSeotdaHand(c('1-tti'), c('2-yeol')).baseRank, RANK_ALLI)
})

test('S02 multiplayer special hand precedence & 3-card best-pair selection', () => {
  const r1 = resolveSeotdaShowdown([
    { seat: 0, hand: [c('3-gwang'), c('7-yeol')] },
    { seat: 1, hand: [c('9-yeol'), c('9-tti')] },
    { seat: 2, hand: [c('10-yeol'), c('10-tti')] },
  ], 0)
  assert.equal(r1.outcome, 'winner')
  assert.deepEqual(r1.winners, [2])

  const r2 = resolveSeotdaShowdown([
    { seat: 0, hand: [c('3-gwang'), c('7-yeol')] },
    { seat: 1, hand: [c('8-gwang'), c('8-yeol')] },
    { seat: 2, hand: [c('4-yeol'), c('9-yeol')] },
  ], 0)
  assert.equal(r2.outcome, 'winner')
  assert.equal(r2.reason, 'ddangjabi')
  assert.deepEqual(r2.winners, [0])

  const combos = evaluate3CardCombos([c('3-gwang'), c('8-gwang'), c('2-tti')])
  assert.equal(combos.length, 3)
  assert.equal(bestPairFrom3([c('3-gwang'), c('8-gwang'), c('2-tti')]).eval.name, '38광땡')
})

test('S03 2-stage betting with Korean actions (PPING / QUARTER / HALF / DDADANG) and chip conservation', () => {
  const sec = defaultSeotdaSection()
  const started = startSeotdaRound('r-kor', 20, 0, '2card', 101)
  sec.round = started.round
  assert.equal(started.walletDelta, -160) // 8A reserve
  assert.equal(sec.round.phase, 'BETTING_1')
  assert.equal(sec.round.seats[0].cards.length, 1)

  const allowed0 = allowedSeotdaActions(sec.round, 0)
  assert.ok(allowed0.includes('CHECK'))
  assert.ok(allowed0.includes('PPING'))
  assert.ok(allowed0.includes('HALF'))

  // Seat 0 opens with HALF (pot=80 -> +40)
  const halfCost = actionCost(sec.round, 0, 'HALF')
  assert.equal(halfCost, 40)
  assert.equal(applySeotdaSeatAction(sec, 0, 'HALF', 1).applied, true)
  assert.equal(sec.round.currentTarget, 60)

  // Seat 1 raises with DDADANG (+80 -> target 140)
  assert.ok(allowedSeotdaActions(sec.round, 1).includes('DDADANG'))
  assert.equal(applySeotdaSeatAction(sec, 1, 'DDADANG', 2).applied, true)
  assert.equal(sec.round.currentTarget, 140)
  assert.equal(sec.round.raiseCount, 2) // Stage 1 raise cap reached

  // Seats 2 & 3 fold, Seat 0 calls 80 -> advances to BETTING_2 with 2nd card dealt!
  assert.equal(applySeotdaSeatAction(sec, 2, 'FOLD', 3).applied, true)
  assert.equal(applySeotdaSeatAction(sec, 3, 'FOLD', 4).applied, true)
  assert.equal(applySeotdaSeatAction(sec, 0, 'CALL', 5).applied, true)

  assert.equal(sec.round.phase, 'BETTING_2')
  assert.equal(sec.round.seats[0].cards.length, 2)
  assert.equal(sec.round.seats[1].cards.length, 2)
  assert.equal(sec.round.seats[2].cards.length, 1) // folded seat did not receive 2nd card
  assert.equal(sec.round.raiseCount, 0) // reset for Stage 2

  // Check-check to showdown
  applySeotdaSeatAction(sec, 0, 'CHECK', 6)
  let res = applySeotdaSeatAction(sec, 1, 'CHECK', 7)
  while (sec.round.phase === 'REMATCH_READY') {
    res = confirmSeotdaRematch(sec, 8)
  }
  assert.equal(sec.round.phase, 'SETTLED')
  const totalShares = Object.values(sec.round.settlement.shares).reduce((a, b) => a + b, 0)
  assert.equal(totalShares, sec.round.pot)
  assert.ok(res.learning !== null)
})

test('S04 3-card Seotda deals 2 -> 3 cards and lets surviving player pick any 2-of-3 pair', () => {
  const sec = defaultSeotdaSection()
  sec.round = startSeotdaRound('r-3c', 10, 0, '3card', 404).round
  assert.equal(sec.round.mode, '3card')
  assert.equal(sec.round.seats[0].cards.length, 2)

  // Stage 1: everyone checks -> deals 3rd card
  for (let s = 0; s < 4; s++) assert.equal(applySeotdaSeatAction(sec, s, 'CHECK', s + 1).applied, true)
  assert.equal(sec.round.phase, 'BETTING_2')
  for (let s = 0; s < 4; s++) assert.equal(sec.round.seats[s].cards.length, 3)

  // Verify 12 distinct cards dealt across 4 seats
  const all12 = sec.round.seats.flatMap(s => s.cards.map(x => x.id))
  assert.equal(new Set(all12).size, 12)

  // Stage 2: everyone checks -> enters SELECT_PAIR for player
  for (let s = 0; s < 4; s++) assert.equal(applySeotdaSeatAction(sec, s, 'CHECK', 10 + s).applied, true)
  assert.equal(sec.round.phase, 'SELECT_PAIR')

  // Player selects pair [0, 2]
  let sel = selectSeotdaPair(sec, [0, 2], 20)
  assert.equal(sel.applied, true)
  while (sec.round.phase === 'REMATCH_READY') {
    sel = confirmSeotdaRematch(sec, 21)
  }
  assert.equal(sec.round.phase, 'SETTLED')
  assert.deepEqual(sec.round.seats[0].selectedPair, sec.round.rematchCount > 0 ? [0, 1] : [0, 2])
})

test('S05 player fold -> step-by-step spectate matches FAST_FORWARD_SEOTDA identically (same seed)', () => {
  for (const mode of ['2card', '3card']) {
    for (const seed of [1001, 2026]) {
      const a = defaultSeotdaSection()
      const b = defaultSeotdaSection()
      a.round = startSeotdaRound('r-s', 20, 0, mode, seed).round
      b.round = startSeotdaRound('r-s', 20, 0, mode, seed).round

      applySeotdaSeatAction(a, 0, 'FOLD', 1)
      applySeotdaSeatAction(b, 0, 'FOLD', 1)

      let guard = 0
      while (a.round.phase !== 'SETTLED' && guard++ < 96) {
        if (a.round.phase === 'BETTING_1' || a.round.phase === 'BETTING_2') stepSeotdaNpc(a, 10, undefined, 96)
        else if (a.round.phase === 'REMATCH_READY') confirmSeotdaRematch(a, 10)
      }
      fastForwardSeotda(b, 10, undefined, 96)

      assert.equal(a.round.phase, 'SETTLED')
      assert.equal(b.round.phase, 'SETTLED')
      assert.deepEqual(a.round.log, b.round.log)
      assert.deepEqual(a.round.settlement.shares, b.round.settlement.shares)
      assert.equal(a.round.settlement.playerRefund, 140) // 160 reserve - 20 ante = 140 refund
    }
  }
})

test('S06 odd pot split clockwise & deterministic NPC decision without hidden cards', () => {
  const shares = distributePot(101, [0, 3], 2)
  assert.equal(shares[3], 51)
  assert.equal(shares[0], 50)

  const input = {
    seatId: 1,
    persona: 'anoko',
    mode: '2card',
    stage: 2,
    myCards: [c('8-gwang'), c('8-yeol')],
    opponents: [{ seatId: 0, aggressionLevel: 2 }, { seatId: 2, aggressionLevel: 0 }],
    pot: 120,
    toCall: 40,
    ante: 20,
    allowedActions: ['CALL', 'QUARTER', 'HALF', 'DDADANG', 'FOLD'],
    actionCosts: { CALL: 40, QUARTER: 70, HALF: 100, DDADANG: 120, FOLD: 0 },
    prngState: 55555,
    samples: 128,
  }
  const d1 = decideSeotdaNpcAction(input)
  const d2 = decideSeotdaNpcAction(input)
  assert.deepEqual(d1, d2)
})
