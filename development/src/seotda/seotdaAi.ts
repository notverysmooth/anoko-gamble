import {
  defaultAiMemory,
  effectivePersonaParams,
  opponentRangeWeight,
  type AdaptiveAiMemory,
} from '../ai/adaptiveAi'
import { nextFloat, nextUint32, type PrngState } from './prng'
import {
  bestPairFrom3,
  evaluateSeotdaHand,
  resolveSeotdaShowdown,
  SEOTDA_CONFIG,
  SEOTDA_DECK,
  seotdaStrength01,
  type NpcPersona,
  type SeatId,
  type SeotdaCard,
  type SeotdaMode,
  type ShowdownEntry,
} from './seotdaRules'

export type SeotdaBetAction = 'CHECK' | 'CALL' | 'PPING' | 'QUARTER' | 'HALF' | 'DDADANG' | 'FOLD'

export type SeotdaPublicOpponent = {
  seatId: SeatId
  aggressionLevel: 0 | 1 | 2
}

// Strictly isolated NPC input: NO opponent hidden cards, NO actual remaining deck order, NO future cards.
export type SeotdaNpcInput = {
  seatId: SeatId
  persona: NpcPersona
  mode: SeotdaMode
  stage: 1 | 2
  myCards: readonly SeotdaCard[]
  opponents: readonly SeotdaPublicOpponent[]
  pot: number
  toCall: number
  ante: number
  allowedActions: readonly SeotdaBetAction[]
  actionCosts: Partial<Record<SeotdaBetAction, number>>
  prngState: PrngState
  aiMemory?: AdaptiveAiMemory
  samples?: number
}

export type SeotdaNpcDecision = {
  action: SeotdaBetAction
  prngState: PrngState
  wasBluffing: boolean
  estimatedEquity: number
}

function drawDistinct(pool: readonly SeotdaCard[], count: number, prng: PrngState): { picked: SeotdaCard[]; next: PrngState } {
  const work = [...pool]
  const picked: SeotdaCard[] = []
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

export function decideSeotdaNpcAction(input: SeotdaNpcInput): SeotdaNpcDecision {
  const allowed = input.allowedActions
  if (allowed.length === 0) throw new Error('NPC has no allowed actions')
  if (allowed.length === 1) {
    return { action: allowed[0]!, prngState: input.prngState, wasBluffing: false, estimatedEquity: 0.5 }
  }

  const memory = input.aiMemory ?? defaultAiMemory()
  const samples = input.samples ?? SEOTDA_CONFIG.npcSamples
  const myIds = new Set(input.myCards.map(c => c.id))
  const pool = SEOTDA_DECK.filter(c => !myIds.has(c.id))
  const oppCount = Math.max(1, input.opponents.length)
  const facingPlayerAggression = input.opponents.some(o => o.seatId === 0 && o.aggressionLevel > 0)
  const anyHeavyAggression = input.opponents.some(o => o.aggressionLevel >= 2)

  // Determine how many virtual cards to sample per seat in each Monte Carlo rollout.
  const myNeed = input.mode === '3card' ? Math.max(0, 3 - input.myCards.length) : Math.max(0, 2 - input.myCards.length)
  const oppNeed = input.mode === '3card' ? 3 : 2
  const totalDraw = myNeed + oppCount * oppNeed

  let prng = input.prngState
  let weightedScore = 0
  let totalWeight = 0

  for (let s = 0; s < samples; s++) {
    const draw = drawDistinct(pool, totalDraw, prng)
    prng = draw.next
    let cursor = 0

    // Assemble my final hand for this rollout.
    let myFinal: [SeotdaCard, SeotdaCard]
    if (input.mode === '3card') {
      const full3: [SeotdaCard, SeotdaCard, SeotdaCard] = [
        input.myCards[0] ?? draw.picked[cursor++]!,
        input.myCards[1] ?? draw.picked[cursor++]!,
        input.myCards[2] ?? draw.picked[cursor++]!,
      ]
      myFinal = bestPairFrom3(full3, anyHeavyAggression).cards
    } else {
      myFinal = [
        input.myCards[0] ?? draw.picked[cursor++]!,
        input.myCards[1] ?? draw.picked[cursor++]!,
      ]
    }

    const entries: ShowdownEntry[] = [{ seat: input.seatId, hand: myFinal }]
    let sampleWeight = 1

    for (let o = 0; o < oppCount; o++) {
      const opp = input.opponents[o]!
      let oppHand: [SeotdaCard, SeotdaCard]
      if (input.mode === '3card') {
        const opp3: [SeotdaCard, SeotdaCard, SeotdaCard] = [
          draw.picked[cursor++]!,
          draw.picked[cursor++]!,
          draw.picked[cursor++]!,
        ]
        oppHand = bestPairFrom3(opp3, opp.aggressionLevel >= 2).cards
      } else {
        oppHand = [draw.picked[cursor++]!, draw.picked[cursor++]!]
      }
      const oppEval = evaluateSeotdaHand(oppHand[0], oppHand[1])
      const oppStr = seotdaStrength01(oppEval)
      sampleWeight *= opponentRangeWeight(oppStr, opp.aggressionLevel, opp.seatId === 0, memory)
      entries.push({ seat: opp.seatId, hand: oppHand })
    }

    const res = resolveSeotdaShowdown(entries, 0, SEOTDA_CONFIG.maxRematches)
    let val = 0
    if (res.outcome === 'winner') {
      val = res.winners.includes(input.seatId) ? 1 / res.winners.length : 0
    } else if (res.outcome === 'split') {
      val = res.winners.includes(input.seatId) ? 1 / res.winners.length : 0
    } else {
      val = 1 / (oppCount + 1)
    }

    weightedScore += val * sampleWeight
    totalWeight += sampleWeight
  }

  const q = totalWeight > 0 ? weightedScore / totalWeight : 0.5
  const basePersona = SEOTDA_CONFIG.personas[input.persona]
  const params = effectivePersonaParams(input.persona, basePersona, memory, facingPlayerAggression)

  const canCheck = allowed.includes('CHECK')
  const canCall = allowed.includes('CALL')
  const canPping = allowed.includes('PPING')
  const canQuarter = allowed.includes('QUARTER')
  const canHalf = allowed.includes('HALF')
  const canDdadang = allowed.includes('DDADANG')
  const canFold = allowed.includes('FOLD')

  const p = input.toCall > 0 ? input.toCall / (input.pot + input.toCall) : 0
  // Stage 1 is slightly looser to keep hands interesting before seeing the final card.
  const stageAdj = input.stage === 1 ? -0.04 : 0
  const callThreshold = p + params.callMargin + stageAdj
  const raiseThreshold = params.raiseThreshold + (input.stage === 1 ? 0.04 : 0)

  const r1 = nextFloat(prng)
  prng = r1.next
  const r2 = nextFloat(prng)
  prng = r2.next

  let action: SeotdaBetAction
  let wasBluffing = false

  // Helper to pick an aggressive sizing matching hand strength & persona.
  const pickStrongBet = (): SeotdaBetAction | null => {
    if (q >= raiseThreshold + 0.16) {
      // Monster hand: Anoko occasionally slowplays Stage 1 to trap aggressive players.
      if (input.persona === 'anoko' && input.stage === 1 && r2.value < 0.28) {
        return canCheck ? 'CHECK' : (canCall ? 'CALL' : null)
      }
      if (canDdadang && r2.value < 0.55) return 'DDADANG'
      if (canHalf) return 'HALF'
      if (canQuarter) return 'QUARTER'
      if (canPping) return 'PPING'
    }
    if (q >= raiseThreshold + 0.06) {
      if (canHalf && (input.persona !== 'timid' || r2.value < 0.45)) return 'HALF'
      if (canQuarter) return 'QUARTER'
      if (canPping) return 'PPING'
    }
    if (q >= raiseThreshold) {
      if (canQuarter && r2.value < 0.65) return 'QUARTER'
      if (canPping) return 'PPING'
      if (canHalf) return 'HALF'
    }
    return null
  }

  const strongChoice = pickStrongBet()
  if (strongChoice && allowed.includes(strongChoice)) {
    action = strongChoice
  } else if (canCheck) {
    // Free check spot: occasional probe PPING or bluff HALF.
    if (r1.value < params.bluffRate && (canHalf || canPping || canQuarter)) {
      wasBluffing = q < 0.42
      if (input.persona === 'bluff' && canHalf && r2.value < 0.55) action = 'HALF'
      else if (canPping) action = 'PPING'
      else if (canQuarter) action = 'QUARTER'
      else action = 'CHECK'
    } else if (q >= 0.48 && canPping && r2.value < 0.35) {
      action = 'PPING'
    } else {
      action = 'CHECK'
    }
  } else if (canCall && q >= callThreshold) {
    // Eligible to call; occasional semi-bluff / pressure raise if persona bluff triggers.
    if (r1.value < params.bluffRate && (canHalf || canQuarter || canDdadang)) {
      wasBluffing = q < 0.44
      if (input.persona === 'bluff' && canDdadang && r2.value < 0.4) action = 'DDADANG'
      else if (canHalf && r2.value < 0.6) action = 'HALF'
      else if (canQuarter) action = 'QUARTER'
      else action = 'CALL'
    } else {
      action = 'CALL'
    }
  } else if (canFold) {
    // Rare desperation bluff by Bluff Mob when facing small bet with weak hand.
    if (input.persona === 'bluff' && input.toCall <= input.ante * 2 && r1.value < params.bluffRate * 0.45 && canHalf) {
      wasBluffing = true
      action = 'HALF'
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
