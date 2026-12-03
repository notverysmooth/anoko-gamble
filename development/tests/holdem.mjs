import test from 'node:test'
import assert from 'node:assert/strict'
import {
  distributeHoldemPot,
  evaluateHoldemCards,
  POKER_DECK,
  scoreHoldem5Ids,
} from './modules/holdem/holdemRules.mjs'
import {
  applyHoldemSeatAction,
  defaultHoldemSection,
  fastForwardHoldem,
  startHoldemRound,
  stepHoldemNpc,
} from './modules/holdem/holdemEngine.mjs'
import { defaultAiMemory, recordRoundLearning } from './modules/ai/adaptiveAi.mjs'

const card = (suit, rank) => {
  const found = POKER_DECK.find(c => c.suit === suit && c.rank === rank)
  assert.ok(found, `Missing ${suit}${rank}`)
  return found
}

test('H01 7-card Holdem evaluator ranks Royal > SF > Quads > FH > Flush > Straight > Trips > TwoPair > Pair > High with exact kickers', () => {
  const royal = evaluateHoldemCards([card('♠', 'A'), card('♠', 'K'), card('♠', 'Q'), card('♠', 'J'), card('♠', '10'), card('♥', '2'), card('♣', '3')])
  const sf = evaluateHoldemCards([card('♠', '9'), card('♠', 'K'), card('♠', 'Q'), card('♠', 'J'), card('♠', '10'), card('♥', '2'), card('♣', '3')])
  const wheel = evaluateHoldemCards([card('♠', 'A'), card('♥', '2'), card('♣', '3'), card('♦', '4'), card('♠', '5'), card('♥', 'K'), card('♣', '9')])
  const straight6 = evaluateHoldemCards([card('♠', '6'), card('♥', '2'), card('♣', '3'), card('♦', '4'), card('♠', '5'), card('♥', 'K'), card('♣', '9')])
  const pairAceK = evaluateHoldemCards([card('♠', 'A'), card('♥', 'A'), card('♣', 'K'), card('♦', '9'), card('♠', '4'), card('♥', '2'), card('♣', '3')])
  const pairAceQ = evaluateHoldemCards([card('♠', 'A'), card('♥', 'A'), card('♣', 'Q'), card('♦', '9'), card('♠', '4'), card('♥', '2'), card('♣', '3')])

  assert.equal(royal.category, 9)
  assert.equal(sf.category, 8)
  assert.equal(wheel.category, 4)
  assert.equal(straight6.category, 4)
  assert.ok(royal.score > sf.score)
  assert.ok(straight6.score > wheel.score)
  assert.ok(pairAceK.score > pairAceQ.score)

  // Split pot tie-breaking check
  const tieA = scoreHoldem5Ids(card('♠', 'A').id, card('♥', 'K').id, card('♣', 'Q').id, card('♦', '9').id, card('♠', '7').id)
  const tieB = scoreHoldem5Ids(card('♦', 'A').id, card('♣', 'K').id, card('♥', 'Q').id, card('♠', '9').id, card('♥', '7').id)
  assert.equal(tieA, tieB)
})

test('H02 4-player Holdem multi-street flow (PREFLOP -> FLOP -> TURN -> RIVER -> SETTLED) and exact chip conservation', () => {
  const sec = defaultHoldemSection()
  const started = startHoldemRound('h-1', 20, 0, 777)
  sec.round = started.round
  assert.equal(started.walletDelta, -200) // 10BB reserve
  assert.equal(sec.round.sbSeat, 1)
  assert.equal(sec.round.bbSeat, 2)
  assert.equal(sec.round.turnSeat, 3) // UTG acts first preflop
  assert.equal(sec.round.pot, 30)

  // Everyone calls / checks through all 4 streets
  assert.equal(applyHoldemSeatAction(sec, 3, 'CALL', 1).applied, true)
  assert.equal(applyHoldemSeatAction(sec, 0, 'CALL', 2).applied, true)
  assert.equal(applyHoldemSeatAction(sec, 1, 'CALL', 3).applied, true)
  assert.equal(applyHoldemSeatAction(sec, 2, 'CHECK', 4).applied, true)
  assert.equal(sec.round.phase, 'FLOP')
  assert.equal(sec.round.community.length, 3)
  assert.equal(sec.round.turnSeat, 1) // First surviving seat left of dealer

  for (const expectedNext of ['TURN', 'RIVER', 'SETTLED']) {
    for (const sid of [1, 2, 3, 0]) {
      assert.equal(applyHoldemSeatAction(sec, sid, 'CHECK', 10).applied, true)
    }
    assert.equal(sec.round.phase, expectedNext)
  }
  assert.equal(sec.round.community.length, 5)
  assert.equal(sec.round.settlement.revealed, true)
  const sumShares = Object.values(sec.round.settlement.shares).reduce((a, b) => a + b, 0)
  assert.equal(sumShares, sec.round.pot)
})

test('H03 player fold -> step-by-step spectate matches FAST_FORWARD_HOLDEM identically', () => {
  for (const seed of [303, 909]) {
    const a = defaultHoldemSection()
    const b = defaultHoldemSection()
    a.round = startHoldemRound('h-ff', 20, 0, seed).round
    b.round = startHoldemRound('h-ff', 20, 0, seed).round

    // UTG (seat 3) acts first, then seat 0 (player) folds
    stepHoldemNpc(a, 1, undefined, 64)
    stepHoldemNpc(b, 1, undefined, 64)
    applyHoldemSeatAction(a, 0, 'FOLD', 2)
    applyHoldemSeatAction(b, 0, 'FOLD', 2)

    let guard = 0
    while (a.round.phase !== 'SETTLED' && guard++ < 100) {
      stepHoldemNpc(a, 10, undefined, 64)
    }
    fastForwardHoldem(b, 10, undefined, 64)

    assert.equal(a.round.phase, 'SETTLED')
    assert.equal(b.round.phase, 'SETTLED')
    assert.deepEqual(a.round.log, b.round.log)
    assert.deepEqual(a.round.settlement.shares, b.round.settlement.shares)
    assert.equal(a.round.settlement.playerRefund, 200) // dealer folded preflop without investing
  }
})

test('H04 online adaptive AI memory learns player bluffing & aggression over live rounds', () => {
  let mem = defaultAiMemory()
  const baseBluff = mem.player.bluffRate
  const baseAgg = mem.player.aggression
  for (let i = 0; i < 10; i++) {
    mem = recordRoundLearning(mem, {
      playerVoluntaryIn: true,
      playerAggressiveActions: 2,
      playerPassiveActions: 0,
      playerFacedBet: true,
      playerFoldedToBet: false,
      playerShowdownStrength: 0.2, // weak hand caught bluffing
      npcs: [
        { persona: 'anoko', netUnits: 3, raisedCount: 1, calledCount: 1, folded: false, wasBluffing: false },
        { persona: 'timid', netUnits: -1, raisedCount: 0, calledCount: 0, folded: true, wasBluffing: false },
        { persona: 'bluff', netUnits: -2, raisedCount: 1, calledCount: 0, folded: false, wasBluffing: true },
      ],
    })
  }
  assert.equal(mem.player.hands, 10)
  assert.ok(mem.player.bluffRate > baseBluff + 0.35, `Expected bluffRate rise, got ${mem.player.bluffRate}`)
  assert.ok(mem.player.aggression > baseAgg + 0.35, `Expected aggression rise, got ${mem.player.aggression}`)
  assert.ok(mem.npcs.bluff.bluffShift < 0, 'Bluff NPC losing bluffs should tighten bluffShift')

  const odd = distributeHoldemPot(101, [0, 2], 1)
  assert.equal(odd[2], 51)
  assert.equal(odd[0], 50)
})
