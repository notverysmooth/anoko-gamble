import {
  defaultAiMemory,
  effectivePersonaParams,
  opponentRangeWeight,
  type AdaptiveAiMemory,
} from '../ai/adaptiveAi'
import { nextFloat, nextUint32, type PrngState } from '../seotda/prng'
import {
  bestHoldemScoreIds,
  HOLDEM_CONFIG,
  holdemStrength01,
  type NpcPersona,
  type PokerCard,
  type SeatId,
} from './holdemRules'

export type HoldemBetAction = 'CHECK' | 'CALL' | 'BET_SMALL' | 'BET_HALF' | 'BET_POT' | 'FOLD'
export type HoldemStreet = 'PREFLOP' | 'FLOP' | 'TURN' | 'RIVER'

export type HoldemPublicOpponent = {
  seatId: SeatId
  aggressionLevel: 0 | 1 | 2
}

// Strictly isolated input: ONLY own 2 hole cards + public community cards + public betting history.
export type HoldemNpcInput = {
  seatId: SeatId
  persona: NpcPersona
  street: HoldemStreet
  myHole: readonly [PokerCard, PokerCard]
  community: readonly PokerCard[]
  opponents: readonly HoldemPublicOpponent[]
  pot: number
  toCall: number
  bb: number
  allowedActions: readonly HoldemBetAction[]
  prngState: PrngState
  aiMemory?: AdaptiveAiMemory
  samples?: number
}

export type HoldemNpcDecision = {
  action: HoldemBetAction
  prngState: PrngState
  wasBluffing: boolean
  estimatedEquity: number
}

function drawDistinctIds(pool: readonly number[], count: number, prng: PrngState): { picked: number[]; next: PrngState } {
  const work = [...pool]
  const picked: number[] = []
  let state = prng
  for (let i = 0; i < count; i++) {
    const r = nextUint32(state)
    state = r.next
    const idx = i + (r.value % (work.length - i))
    const tmp = work[i]!
    work[i] = work[idx]!
    work[idx] = tmp
    picked.push(work[i]!)
  }
  return { picked, next: state }
}

export function decideHoldemNpcAction(input: HoldemNpcInput): HoldemNpcDecision {
  const allowed = input.allowedActions
  if (allowed.length === 0) throw new Error('Holdem NPC has no allowed actions')
  if (allowed.length === 1) {
    return { action: allowed[0]!, prngState: input.prngState, wasBluffing: false, estimatedEquity: 0.5 }
  }

  const memory = input.aiMemory ?? defaultAiMemory()
  const samples = input.samples ?? HOLDEM_CONFIG.npcSamples
  const known = new Uint8Array(52)
  known[input.myHole[0].id] = 1
  known[input.myHole[1].id] = 1
  for (const c of input.community) known[c.id] = 1

  const pool: number[] = []
  for (let id = 0; id < 52; id++) if (!known[id]) pool.push(id)

  const oppCount = Math.max(1, input.opponents.length)
  const boardNeed = Math.max(0, 5 - input.community.length)
  const totalDraw = boardNeed + oppCount * 2
  const facingPlayerAggression = input.opponents.some(o => o.seatId === 0 && o.aggressionLevel > 0)

  const baseBoard = input.community.map(c => c.id)
  const my0 = input.myHole[0].id
  const my1 = input.myHole[1].id

  let prng = input.prngState
  let weightedScore = 0
  let totalWeight = 0

  for (let s = 0; s < samples; s++) {
    const draw = drawDistinctIds(pool, totalDraw, prng)
    prng = draw.next
    let cur = 0

    const board = [...baseBoard]
    for (let b = 0; b < boardNeed; b++) board.push(draw.picked[cur++]!)

    const myScore = bestHoldemScoreIds([my0, my1, board[0]!, board[1]!, board[2]!, board[3]!, board[4]!])
    let sampleWeight = 1
    let bestOpp = -1
    let tiesWithMe = 1

    for (let o = 0; o < oppCount; o++) {
      const opp = input.opponents[o]!
      const o0 = draw.picked[cur++]!
      const o1 = draw.picked[cur++]!
      const oScore = bestHoldemScoreIds([o0, o1, board[0]!, board[1]!, board[2]!, board[3]!, board[4]!])
      const oppStr = holdemStrength01(oScore)
      sampleWeight *= opponentRangeWeight(oppStr, opp.aggressionLevel, opp.seatId === 0, memory)
      if (oScore > bestOpp) bestOpp = oScore
      if (oScore === myScore) tiesWithMe++
    }

    let val = 0
    if (myScore > bestOpp) val = 1
    else if (myScore === bestOpp) val = 1 / tiesWithMe

    weightedScore += val * sampleWeight
    totalWeight += sampleWeight
  }

  const q = totalWeight > 0 ? weightedScore / totalWeight : 0.5
  const basePersona = HOLDEM_CONFIG.personas[input.persona]
  const params = effectivePersonaParams(input.persona, basePersona, memory, facingPlayerAggression)

  const canCheck = allowed.includes('CHECK')
  const canCall = allowed.includes('CALL')
  const canSmall = allowed.includes('BET_SMALL')
  const canHalf = allowed.includes('BET_HALF')
  const canPot = allowed.includes('BET_POT')
  const canFold = allowed.includes('FOLD')

  const p = input.toCall > 0 ? input.toCall / (input.pot + input.toCall) : 0
  // Preflop is slightly looser so multiway flops happen often; River is sharper.
  const streetAdj = input.street === 'PREFLOP' ? -0.05 : input.street === 'RIVER' ? 0.03 : 0
  const callThreshold = p + params.callMargin + streetAdj
  const raiseThreshold = params.raiseThreshold + (input.street === 'PREFLOP' ? 0.04 : 0)

  const r1 = nextFloat(prng)
  prng = r1.next
  const r2 = nextFloat(prng)
  prng = r2.next

  let action: HoldemBetAction
  let wasBluffing = false

  if (q >= raiseThreshold + 0.16 && (canPot || canHalf || canSmall)) {
    // Occasional Anoko slowplay on Flop/Turn with a monster hand.
    if (input.persona === 'anoko' && (input.street === 'FLOP' || input.street === 'TURN') && r2.value < 0.25) {
      action = canCheck ? 'CHECK' : (canCall ? 'CALL' : (canSmall ? 'BET_SMALL' : allowed[0]!))
    } else if (canPot && r2.value < 0.55) {
      action = 'BET_POT'
    } else if (canHalf) {
      action = 'BET_HALF'
    } else {
      action = 'BET_SMALL'
    }
  } else if (q >= raiseThreshold && (canHalf || canSmall || canPot)) {
    if (canHalf && (input.persona !== 'timid' || r2.value < 0.5)) action = 'BET_HALF'
    else if (canSmall) action = 'BET_SMALL'
    else action = 'BET_POT'
  } else if (canCheck) {
    if (r1.value < params.bluffRate && (canHalf || canSmall)) {
      wasBluffing = q < 0.36
      action = input.persona === 'bluff' && canHalf && r2.value < 0.6 ? 'BET_HALF' : (canSmall ? 'BET_SMALL' : 'BET_HALF')
    } else if (q >= 0.48 && canSmall && r2.value < 0.32) {
      action = 'BET_SMALL'
    } else {
      action = 'CHECK'
    }
  } else if (canCall && q >= callThreshold) {
    if (r1.value < params.bluffRate * 0.8 && (canHalf || canSmall)) {
      wasBluffing = q < 0.38
      action = canHalf && r2.value < 0.5 ? 'BET_HALF' : (canSmall ? 'BET_SMALL' : 'CALL')
    } else {
      action = 'CALL'
    }
  } else if (canFold) {
    if (input.persona === 'bluff' && input.street !== 'PREFLOP' && input.toCall <= input.bb * 2 && r1.value < params.bluffRate * 0.45 && canHalf) {
      wasBluffing = true
      action = 'BET_HALF'
    } else {
      action = 'FOLD'
    }
  } else {
    action = allowed[0]!
  }

  if (!allowed.includes(action)) {
    action = canCheck ? 'CHECK' : (canCall ? 'CALL' : allowed[0]!)
    wasBluffing = false
  }

  return { action, prngState: prng, wasBluffing, estimatedEquity: q }
}
