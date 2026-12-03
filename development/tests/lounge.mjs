import test from 'node:test'
import assert from 'node:assert/strict'
import {
  activeGameOf,
  applyAction,
  canShop,
  gameBetCap,
  newGame,
} from './modules/blackjack/blackjackEngine.mjs'
import { WEALTH_CONFIG } from './modules/blackjack/blackjackWealth.mjs'
import { DamagedGame, migrateGame, needsMigration } from './modules/blackjack/blackjackStore.mjs'

let seq = 0
function act(game, move, now = 1000) {
  let roundId = game.round?.id ?? null
  if (move.type === 'START_SEOTDA' || move.type === 'START_POKER' || move.type === 'START_HOLDEM' || move.type === 'RESET_AI_MEMORY') {
    roundId = null
  } else if (move.type.includes('SEOTDA')) {
    roundId = game.seotda.round?.id ?? null
  } else if (move.type.includes('POKER')) {
    roundId = game.poker.round?.id ?? null
  } else if (move.type.includes('HOLDEM')) {
    roundId = game.holdem.round?.id ?? null
  }
  return applyAction(game, {
    ...move,
    actionId: `a-${++seq}`,
    expectedRevision: game.revision,
    roundId,
  }, now)
}

test('L01 single unfinished round lock across all 4 games (Blackjack, Seotda, Poker, Holdem) and Shop', () => {
  let g = newGame()
  g = act(g, { type: 'START_HOLDEM', bb: 20, seed: 42 })
  assert.ok(g)
  assert.equal(activeGameOf(g), 'holdem')
  assert.equal(canShop(g), false)
  assert.equal(act(g, { type: 'START_ROUND', bet: 50 }), null)
  assert.equal(act(g, { type: 'START_SEOTDA', ante: 20 }), null)
  assert.equal(act(g, { type: 'START_POKER', bet: 20 }), null)
  assert.equal(act(g, { type: 'BUY_COIN', qty: 1 }), null)

  // Step UTG (seat 3), fold player, fast-forward -> Holdem settles & updates AI memory!
  g = act(g, { type: 'STEP_HOLDEM_NPC', samples: 48 })
  g = act(g, { type: 'HOLDEM_ACTION', action: 'FOLD' })
  g = act(g, { type: 'FAST_FORWARD_HOLDEM', samples: 48 })
  assert.equal(g.holdem.round.phase, 'SETTLED')
  assert.equal(g.aiMemory.player.hands, 1)
  assert.equal(activeGameOf(g), null)
  assert.equal(canShop(g), true)
  g = act(g, { type: 'CLEAR_HOLDEM_ROUND' })
  assert.equal(g.holdem.round, null)
})

test('L02 Seotda, Poker, and Holdem rounds do NOT advance Blackjack bond maturity counter (settledRounds)', () => {
  let g = newGame()
  g.wallet = 3000
  g = act(g, { type: 'BUY_BOND', qty: 1 })
  assert.equal(g.settledRounds, 0)

  // Play 3 Seotda rounds (2card & 3card)
  for (let i = 0; i < 3; i++) {
    g = act(g, { type: 'START_SEOTDA', ante: 10, mode: i % 2 === 0 ? '2card' : '3card', seed: 100 + i })
    while (g.seotda.round.phase === 'BETTING_1' || g.seotda.round.phase === 'BETTING_2') {
      if (g.seotda.round.turnSeat === 0) {
        g = act(g, { type: 'SEOTDA_ACTION', action: 'FOLD' })
        if (g.seotda.round.phase !== 'SETTLED') g = act(g, { type: 'FAST_FORWARD_SEOTDA', samples: 32 })
      } else {
        g = act(g, { type: 'STEP_SEOTDA_NPC', samples: 32 })
      }
    }
    g = act(g, { type: 'CLEAR_SEOTDA_ROUND' })
  }

  // Play 3 Holdem rounds
  for (let i = 0; i < 3; i++) {
    g = act(g, { type: 'START_HOLDEM', bb: 10, seed: 200 + i })
    while (g.holdem.round.phase !== 'SETTLED') {
      if (g.holdem.round.turnSeat === 0) {
        g = act(g, { type: 'HOLDEM_ACTION', action: 'FOLD' })
        if (g.holdem.round.phase !== 'SETTLED') g = act(g, { type: 'FAST_FORWARD_HOLDEM', samples: 32 })
      } else {
        g = act(g, { type: 'STEP_HOLDEM_NPC', samples: 32 })
      }
    }
    g = act(g, { type: 'CLEAR_HOLDEM_ROUND' })
  }

  // Play 5 Poker rounds
  for (let i = 0; i < 5; i++) {
    g = act(g, { type: 'START_POKER', bet: 10 })
    g = act(g, { type: 'DRAW_POKER', holdMask: 0b11111 })
    g = act(g, { type: 'CLEAR_POKER_ROUND' })
  }

  assert.equal(g.settledRounds, 0)
  assert.equal(g.seotda.stats.played, 3)
  assert.equal(g.holdem.stats.played, 3)
  assert.equal(g.poker.stats.played, 5)
  assert.equal(g.aiMemory.player.hands, 6) // learned from 3 Seotda + 3 Holdem rounds!

  // Reset AI memory cleanly
  g = act(g, { type: 'RESET_AI_MEMORY' })
  assert.equal(g.aiMemory.player.hands, 0)
})

test('L03 1.2.2, 1.3.0, and 1.4.0 -> 1.5.0 migration is idempotent and rejects simultaneous unfinished rounds', () => {
  const base = newGame()
  const v140 = structuredClone(base)
  delete v140.mobWardrobe
  delete v140.mobRoster
  delete v140.lastCutscene
  assert.equal(needsMigration(v140), true)
  const m140 = migrateGame(v140)
  assert.equal(needsMigration(m140), false)
  assert.deepEqual(migrateGame(m140), m140)
  assert.equal(m140.mobWardrobe.playerName, '내 모브')
  assert.equal(m140.mobRoster.timid.chips, 240)
  assert.equal(m140.lastCutscene, null)

  const v122 = structuredClone(v140)
  delete v122.seotda
  delete v122.poker
  delete v122.holdem
  delete v122.aiMemory
  assert.equal(needsMigration(v122), true)
  const m1 = migrateGame(v122)
  assert.equal(needsMigration(m1), false)
  assert.deepEqual(migrateGame(m1), m1)
  assert.equal(m1.holdem.stats.played, 0)
  assert.equal(m1.aiMemory.version, 1)

  // Corrupted dual-active save must throw DamagedGame
  const s1 = act(newGame(), { type: 'START_SEOTDA', ante: 10, seed: 7 })
  const h1 = act(newGame(), { type: 'START_HOLDEM', bb: 10, seed: 8 })
  const dual = structuredClone(s1)
  dual.holdem = h1.holdem
  assert.throws(() => migrateGame(dual), DamagedGame)
})

test('L04 relaxed vault tier caps (2,000 / 5,000 / 15,000 / 50,000) & high-stakes betting across all 4 games', () => {
  assert.deepEqual(
    WEALTH_CONFIG.tiers.map(t => t.maxBet),
    [2000, 5000, 15000, 50000],
  )

  // Default tier (cap 2,000): initial 1,000 all-in in Blackjack & Poker, 100/200 Seotda & Holdem
  let g = newGame()
  assert.equal(gameBetCap(g), 2000)
  const bjAllIn = act(g, { type: 'START_ROUND', bet: 1000 })
  assert.ok(bjAllIn)
  assert.equal(bjAllIn.wallet, 0)

  const pokerAllIn = act(g, { type: 'START_POKER', bet: 1000 })
  assert.ok(pokerAllIn)
  assert.equal(pokerAllIn.wallet, 0)

  const pokerCustom10 = act(g, { type: 'START_POKER', bet: 370 })
  assert.ok(pokerCustom10)
  assert.equal(pokerCustom10.wallet, 630)

  const seotda100 = act(g, { type: 'START_SEOTDA', ante: 100, mode: '2card', seed: 11 })
  assert.ok(seotda100)
  assert.equal(seotda100.wallet, 200) // reserve 800

  const holdem100 = act(g, { type: 'START_HOLDEM', bb: 100, seed: 12 })
  assert.ok(holdem100)
  assert.equal(holdem100.wallet, 0) // reserve 1,000

  // Default tier rejects exceeding 2,000 cap
  g.wallet = 2500
  assert.equal(act(g, { type: 'START_ROUND', bet: 2500 }), null)
  assert.equal(act(g, { type: 'START_POKER', bet: 2500 }), null)
  assert.equal(act(g, { type: 'START_SEOTDA', ante: 500, seed: 13 }), null) // reserve 4,000 > 2,000

  // Silver tier (3,000+ -> cap 5,000) unlocks 500 ante Seotda (reserve 4,000) & 500 BB Holdem (reserve 5,000)
  let silver = newGame()
  silver.wallet = 5000
  assert.equal(gameBetCap(silver), 5000)
  assert.ok(act(silver, { type: 'START_SEOTDA', ante: 500, seed: 14 }))
  assert.ok(act(silver, { type: 'START_HOLDEM', bb: 500, seed: 15 }))
  assert.ok(act(silver, { type: 'START_POKER', bet: 5000 }))

  // Anoko Vault tier (20,000+ -> cap 50,000) unlocks 5,000 ante Seotda & 5,000 BB Holdem & 50,000 Blackjack/Poker
  let anoko = newGame()
  anoko.wallet = 50000
  assert.equal(gameBetCap(anoko), 50000)
  assert.ok(act(anoko, { type: 'START_ROUND', bet: 50000 }))
  assert.ok(act(anoko, { type: 'START_POKER', bet: 50000 }))
  assert.ok(act(anoko, { type: 'START_SEOTDA', ante: 5000, seed: 16 }))
  assert.ok(act(anoko, { type: 'START_HOLDEM', bb: 5000, seed: 17 }))
})
