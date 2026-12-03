import test from 'node:test'
import assert from 'node:assert/strict'
import { applyAction, newGame } from './modules/blackjack/blackjackEngine.mjs'
import { migrateGame, needsMigration } from './modules/blackjack/blackjackStore.mjs'
import { composeHatInnerSvg, composeMobBodyInnerSvg } from './modules/mob/mobWardrobe.mjs'
import { POKER_DECK } from './modules/poker/pokerRules.mjs'

let seq = 0
function act(game, move, now = 2000) {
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
    actionId: `m-${++seq}`,
    expectedRevision: game.revision,
    roundId,
  }, now)
}

function buildLosingPokerDeck() {
  const find = (rank, suit) => POKER_DECK.find(c => c.rank === rank && c.suit === suit)
  // 2♣, 4♦, 7♥, 9♠, K♣ -> high-card king, zero pairs, mixed suits, non-straight
  const five = [
    find('2', '♣'),
    find('4', '♦'),
    find('7', '♥'),
    find('9', '♠'),
    find('K', '♣'),
  ]
  const used = new Set(five.map(c => c.id))
  return [...five, ...POKER_DECK.filter(c => !used.has(c.id))]
}

test('M01 Mob wardrobe shop, outfit equip/unequip, name reroll, and SVG #mob / #hat separation', () => {
  let g = newGame()
  g.wallet = 2000

  assert.equal(composeHatInnerSvg(g.mobWardrobe.outfit.hat), '')
  const bodyOnly = composeMobBodyInnerSvg(g.mobWardrobe.outfit, 'idle')
  assert.ok(bodyOnly.includes('#cfbeea'))
  assert.ok(!bodyOnly.includes('#597d9b'))

  g = act(g, { type: 'BUY_MOB_ITEM', item: 'hat_cap' })
  assert.equal(g.wallet, 1800)
  g = act(g, { type: 'EQUIP_MOB_ITEM', item: 'hat_cap' })
  assert.equal(g.mobWardrobe.outfit.hat, 'cap')

  g = act(g, { type: 'BUY_MOB_ITEM', item: 'garment_rose' })
  g = act(g, { type: 'EQUIP_MOB_ITEM', item: 'garment_rose' })
  g = act(g, { type: 'BUY_MOB_ITEM', item: 'mark_star' })
  g = act(g, { type: 'EQUIP_MOB_ITEM', item: 'mark_star' })
  g = act(g, { type: 'BUY_MOB_ITEM', item: 'prop_sasumata' })
  g = act(g, { type: 'EQUIP_MOB_ITEM', item: 'prop_sasumata' })

  const mobWithProps = composeMobBodyInnerSvg(g.mobWardrobe.outfit, 'idle')
  const hatWithCap = composeHatInnerSvg(g.mobWardrobe.outfit.hat)
  assert.ok(mobWithProps.includes('#f3adba')) // rose pajama
  assert.ok(mobWithProps.includes('#fff3c8')) // star embroidery
  assert.ok(mobWithProps.includes('#bdccd2')) // sasumata fork
  assert.ok(!mobWithProps.includes('#597d9b')) // cap isolated in #hat
  assert.ok(hatWithCap.includes('#597d9b'))

  // Toggle hat off -> #hat empty
  g = act(g, { type: 'EQUIP_MOB_ITEM', item: 'hat_cap' })
  assert.equal(g.mobWardrobe.outfit.hat, 'none')
  assert.equal(composeHatInnerSvg(g.mobWardrobe.outfit.hat), '')

  const prevName = g.mobWardrobe.playerName
  g = act(g, { type: 'REROLL_PLAYER_MOB_NAME', seed: 12345 })
  assert.notEqual(g.mobWardrobe.playerName, prevName)
  assert.notEqual(g.mobWardrobe.playerName, g.mobRoster.timid.name)
  assert.notEqual(g.mobWardrobe.playerName, g.mobRoster.bluff.name)
})

test('M02 Player loss with wallet > 0 does not trigger cutscene, whereas wallet === 0 loss triggers 〈모자만 툭〉 with round outfit snapshot', () => {
  const losingDeck = buildLosingPokerDeck()
  let g = newGame()
  g = act(g, { type: 'BUY_MOB_ITEM', item: 'hat_beret' })
  g = act(g, { type: 'EQUIP_MOB_ITEM', item: 'hat_beret' })
  g.wallet = 150

  g = act(g, { type: 'START_POKER', bet: 100, deck: losingDeck })
  g = act(g, { type: 'DRAW_POKER', holdMask: 0b11111 })
  assert.equal(g.wallet, 50)
  assert.equal(g.lastCutscene, null)
  g = act(g, { type: 'CLEAR_POKER_ROUND' })

  g = act(g, { type: 'START_POKER', bet: 50, deck: losingDeck })
  const roundId = g.poker.round.id
  g = act(g, { type: 'DRAW_POKER', holdMask: 0b11111 })
  assert.equal(g.wallet, 0)
  assert.ok(g.lastCutscene)
  assert.equal(g.lastCutscene.roundId, roundId)
  assert.equal(g.lastCutscene.victimKind, 'player')
  assert.equal(g.lastCutscene.bannerText, '패배!')
  assert.equal(g.lastCutscene.outfit.hat, 'beret')
})

test('M03 NPC Mob elimination triggers 〈모자만 툭〉 and replaces eliminated seat with fresh random Mob', () => {
  let g = newGame()
  g.wallet = 5000
  const doomedId = g.mobRoster.timid.id
  const doomedName = g.mobRoster.timid.name
  const doomedOutfit = structuredClone(g.mobRoster.timid.outfit)
  g.mobRoster.timid.chips = 20

  let found = false
  for (let seed = 1; seed <= 40; seed++) {
    let sim = structuredClone(g)
    sim = act(sim, { type: 'START_SEOTDA', ante: 20, mode: '2card', seed })
    while (sim.seotda.round.phase !== 'SETTLED') {
      if (sim.seotda.round.phase === 'REMATCH_READY') {
        sim = act(sim, { type: 'CONFIRM_SEOTDA_REMATCH' })
      } else if (sim.seotda.round.turnSeat === 0) {
        const toCall = sim.seotda.round.currentTarget - sim.seotda.round.seats[0].committed
        sim = act(sim, { type: 'SEOTDA_ACTION', action: toCall > 0 ? 'CALL' : 'CHECK' })
      } else {
        sim = act(sim, { type: 'STEP_SEOTDA_NPC', samples: 32 })
      }
    }
    const snap2 = sim.seotda.round.npcSnapshots[2]
    if (snap2.busted) {
      assert.equal(snap2.chipsAfter, 0)
      assert.ok(sim.lastCutscene)
      assert.equal(sim.lastCutscene.victimKind, 'npc')
      assert.equal(sim.lastCutscene.victimName, doomedName)
      assert.deepEqual(sim.lastCutscene.outfit, doomedOutfit)
      assert.equal(sim.lastCutscene.bannerText, `${doomedName} 탈락!`)
      assert.notEqual(sim.mobRoster.timid.id, doomedId)
      assert.equal(sim.mobRoster.timid.chips, 240)
      found = true
      break
    }
  }
  assert.ok(found, 'Expected deterministic NPC elimination within 40 seeds')
})

test('M04 FAST_FORWARD_SEOTDA marks cutscene fastForwarded=true when elimination occurs', () => {
  let g = newGame()
  g.wallet = 5000
  g.mobRoster.timid.chips = 20
  g.mobRoster.bluff.chips = 20

  let ffTriggered = false
  for (let seed = 10; seed <= 60; seed++) {
    let sim = structuredClone(g)
    sim = act(sim, { type: 'START_SEOTDA', ante: 20, mode: '2card', seed })
    while (sim.seotda.round.phase !== 'SETTLED') {
      if (sim.seotda.round.turnSeat === 0) {
        sim = act(sim, { type: 'SEOTDA_ACTION', action: 'FOLD' })
        if (sim.seotda.round.phase !== 'SETTLED') sim = act(sim, { type: 'FAST_FORWARD_SEOTDA', samples: 32 })
        break
      } else {
        sim = act(sim, { type: 'STEP_SEOTDA_NPC', samples: 32 })
      }
    }
    if (sim.lastCutscene) {
      assert.equal(sim.lastCutscene.fastForwarded, true)
      assert.equal(sim.lastCutscene.victimKind, 'npc')
      ffTriggered = true
      break
    }
  }
  assert.ok(ffTriggered, 'Expected FAST_FORWARD_SEOTDA NPC elimination within 50 seeds')
})

test('M05 parallel-world scars, fur/face/rare items, custom name, APPLY_MOB_OUTFIT, and legacy 5-field outfit migration', () => {
  let g = newGame()
  g.wallet = 30000

  // Custom player name (valid + rejected empty/too-long)
  assert.equal(act(g, { type: 'SET_PLAYER_MOB_NAME', name: '   ' }), null)
  assert.equal(act(g, { type: 'SET_PLAYER_MOB_NAME', name: '열일곱글자가넘어가는이름테스트입니다' }), null)
  g = act(g, { type: 'SET_PLAYER_MOB_NAME', name: '평행세계 생존자' })
  assert.equal(g.mobWardrobe.playerName, '평행세계 생존자')

  // Buy & equip multiple parallel-world scars simultaneously + dark garment + eyepatch + rare crown + broken sasumata
  for (const item of [
    'fur_shadow',
    'scar_ear_missing',
    'scar_ear_notch',
    'scar_arm_sling',
    'scar_arm_hook',
    'garment_tattered',
    'mark_claw_mark',
    'face_eyepatch',
    'hat_crown',
    'watch_shackle',
    'prop_broken_sasumata',
  ]) {
    g = act(g, { type: 'BUY_MOB_ITEM', item })
    g = act(g, { type: 'EQUIP_MOB_ITEM', item })
  }
  assert.equal(g.mobWardrobe.outfit.fur, 'shadow')
  assert.deepEqual(g.mobWardrobe.outfit.scars, ['ear_notch', 'ear_missing', 'arm_sling', 'arm_hook'])
  assert.equal(g.mobWardrobe.outfit.garment, 'tattered')
  assert.equal(g.mobWardrobe.outfit.face, 'eyepatch')
  assert.equal(g.mobWardrobe.outfit.hat, 'crown')
  assert.equal(g.mobWardrobe.outfit.watch, 'chain_shackle')
  assert.equal(g.mobWardrobe.outfit.prop, 'broken_sasumata')

  // Verify anatomical ear removal, multi-scar stacking & strict #hat separation for new hats
  const bodySvg = composeMobBodyInnerSvg(g.mobWardrobe.outfit, 'idle')
  const hatSvg = composeHatInnerSvg(g.mobWardrobe.outfit.hat)
  assert.ok(bodySvg.includes('#4b505c')) // shadow fur
  assert.ok(!bodySvg.includes('M100 84 C96 81')) // left ear omitted when ear_missing
  assert.ok(bodySvg.includes('#f6f1e6')) // gauze bandage over missing ear (open-head garment)
  assert.ok(bodySvg.includes('#9a7254')) // right-hand hook prosthesis cuff
  assert.ok(bodySvg.includes('#9a95a3')) // tattered pajama
  assert.ok(!bodySvg.includes('#f3c654')) // crown strictly isolated in #hat
  assert.ok(hatSvg.includes('#f3c654'))

  // Hooded pajama + limb/ear scars: hides overlapping ear bandage/stump and uses deflated slim ear/sleeve paths!
  g = act(g, { type: 'EQUIP_MOB_ITEM', item: 'garment_lavender' })
  assert.equal(g.mobWardrobe.outfit.garment, 'lavender')
  const pajamaDeflatedSvg = composeMobBodyInnerSvg(g.mobWardrobe.outfit, 'idle')
  assert.ok(pajamaDeflatedSvg.includes('C 89,75 81,74 80,69')) // deflated slim left ear hood
  assert.ok(pajamaDeflatedSvg.includes('C 196,58 200,51 206,51')) // pinched slim right ear hood
  assert.ok(pajamaDeflatedSvg.includes('C 70,242 66,237 68,229')) // deflated slim empty left sleeve
  assert.ok(!pajamaDeflatedSvg.includes('#c96e68')) // no bare ear gauze overlapping pajama hood!
  assert.ok(!pajamaDeflatedSvg.includes('#f4efe4')) // no bare arm stump overlapping pajama sleeve!

  // Toggle one scar off without clearing others; scar_none clears all
  g = act(g, { type: 'EQUIP_MOB_ITEM', item: 'scar_ear_notch' })
  assert.deepEqual(g.mobWardrobe.outfit.scars, ['ear_missing', 'arm_sling', 'arm_hook'])
  g = act(g, { type: 'EQUIP_MOB_ITEM', item: 'scar_none' })
  assert.deepEqual(g.mobWardrobe.outfit.scars, [])

  // APPLY_MOB_OUTFIT rejects unowned items and accepts owned combinations
  assert.equal(
    act(g, { type: 'APPLY_MOB_OUTFIT', outfit: { ...g.mobWardrobe.outfit, hat: 'anoko_band' } }),
    null,
  )
  const reset = act(g, {
    type: 'APPLY_MOB_OUTFIT',
    outfit: { fur: 'slate', scars: [], garment: 'none', mark: 'plain', face: 'none', hat: 'none', watch: 'none', prop: 'none' },
  })
  assert.ok(reset)
  assert.equal(reset.mobWardrobe.outfit.garment, 'none')

  // Legacy 1.5.0 5-field outfit AND legacy single-scar string outfit both migrate cleanly without DamagedGame
  const legacy5 = structuredClone(newGame())
  delete legacy5.mobWardrobe.outfit.fur
  delete legacy5.mobWardrobe.outfit.scars
  delete legacy5.mobWardrobe.outfit.face
  delete legacy5.mobRoster.timid.outfit.fur
  delete legacy5.mobRoster.timid.outfit.scars
  delete legacy5.mobRoster.timid.outfit.face
  assert.equal(needsMigration(legacy5), true)
  const up5 = migrateGame(legacy5)
  assert.equal(needsMigration(up5), false)
  assert.deepEqual(up5.mobWardrobe.outfit.scars, [])

  const legacySingleScar = structuredClone(newGame())
  delete legacySingleScar.mobWardrobe.outfit.scars
  legacySingleScar.mobWardrobe.outfit.scar = 'ear_missing'
  assert.equal(needsMigration(legacySingleScar), true)
  const upSingle = migrateGame(legacySingleScar)
  assert.equal(needsMigration(upSingle), false)
  assert.deepEqual(upSingle.mobWardrobe.outfit.scars, ['ear_missing'])
})
