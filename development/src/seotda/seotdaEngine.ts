import {
  defaultAiMemory,
  type AdaptiveAiMemory,
  type NpcRoundObservation,
  type RoundLearningInput,
} from '../ai/adaptiveAi'
import type { MobOutfit } from '../mob/mobWardrobe'
import { randomSeed, seedPrng, shuffleWithPrng, type PrngState } from './prng'
import { decideSeotdaNpcAction, type SeotdaBetAction, type SeotdaPublicOpponent } from './seotdaAi'
import {
  bestPairFrom3,
  distributePot,
  evaluateSeotdaHand,
  resolveSeotdaShowdown,
  SEOTDA_CONFIG,
  SEOTDA_DECK,
  SEOTDA_RULES_VERSION,
  SEOTDA_SEATS,
  seotdaStrength01,
  type GusaTrigger,
  type NpcPersona,
  type SeatId,
  type SeatRole,
  type SeotdaCard,
  type SeotdaHandEval,
  type SeotdaMode,
  type ShowdownEntry,
  type ShowdownOutcome,
} from './seotdaRules'

export type SeotdaPhase = 'BETTING_1' | 'BETTING_2' | 'SELECT_PAIR' | 'REMATCH_READY' | 'SETTLED'

export type SeotdaSeatState = {
  id: SeatId
  role: SeatRole
  name: string
  cards: SeotdaCard[] // 1 or 2 cards in 2card mode; 2 or 3 cards in 3card mode; 2 cards after rematch
  selectedPair: [number, number] | null // indices into cards[] for 3card showdown (null -> [0, 1])
  committed: number
  budgetRemaining: number // NPC separate budget or player's remaining reserve
  folded: boolean
  lastAction: SeotdaBetAction | null
  lastPaid: number
  aggressionLevel: 0 | 1 | 2 // public highest aggression shown this round
  bluffedThisRound?: boolean
}

export type SeotdaActionRecord = {
  stage: 1 | 2
  seat: SeatId
  action: SeotdaBetAction
  paid: number
  potAfter: number
}

export type SeotdaSettlement = {
  revealed: boolean
  reason: 'fold_win' | 'amhaeng' | 'ddangjabi' | 'rank' | 'tie_limit'
  winners: SeatId[]
  shares: Record<SeatId, number>
  evals: Record<number, SeotdaHandEval>
  playerRefund: number
  playerPayout: number
  playerNet: number
  settledAt: number
}

export type SeotdaRematchNotice = {
  reason: 'meong_gusa' | 'gusa' | 'tie'
  triggers: GusaTrigger[]
  tiedSeats: SeatId[]
  comparedRank: number
  evals: Record<number, SeotdaHandEval>
  survivors: SeatId[]
}

export type NpcRoundSnapshot = {
  id: string
  name: string
  outfit: MobOutfit
  chipsBefore: number
  chipsAfter?: number
  busted?: boolean
}

export type SeotdaRound = {
  id: string
  rulesVersion: string
  mode: SeotdaMode
  phase: SeotdaPhase
  ante: number
  maxContribution: number // 8A
  leadSeat: SeatId
  turnSeat: SeatId | null
  pendingSeats: SeatId[]
  currentTarget: number
  lastBetDelta: number
  raiseCount: number
  pot: number
  rematchCount: number
  prngState: PrngState
  deck: SeotdaCard[]
  deckCursor: number
  seats: [SeotdaSeatState, SeotdaSeatState, SeotdaSeatState, SeotdaSeatState]
  log: SeotdaActionRecord[]
  rematchNotice: SeotdaRematchNotice | null
  settlement: SeotdaSettlement | null
  playerName?: string
  playerOutfit?: MobOutfit
  npcSnapshots?: Record<2 | 3, NpcRoundSnapshot>
}

export type SeotdaSummary = {
  id: string
  mode: SeotdaMode
  ante: number
  pot: number
  rematchCount: number
  playerCommitted: number
  playerPayout: number
  playerNet: number
  winners: SeatId[]
  reason: SeotdaSettlement['reason']
  settledAt: number
}

export type SeotdaStats = {
  played: number
  wins: number
  splits: number
  losses: number
  folds: number
  rematches: number
}

export type SeotdaSection = {
  nextLeadSeat: SeatId
  round: SeotdaRound | null
  stats: SeotdaStats
  recentRounds: SeotdaSummary[]
}

export type SeotdaStepResult = {
  applied: boolean
  walletDelta: number
  learning: RoundLearningInput | null
}

export function defaultSeotdaSection(): SeotdaSection {
  return {
    nextLeadSeat: 0,
    round: null,
    stats: { played: 0, wins: 0, splits: 0, losses: 0, folds: 0, rematches: 0 },
    recentRounds: [],
  }
}

export function seotdaMaxContribution(ante: number): number {
  return ante * SEOTDA_CONFIG.maxContributionMultiplier
}

export function validSeotdaAnte(ante: number, wallet: number, betCap: number): boolean {
  if (!Number.isInteger(ante) || !SEOTDA_CONFIG.anteOptions.includes(ante)) return false
  const reserve = seotdaMaxContribution(ante)
  return reserve <= wallet && reserve <= betCap
}

export function clockwiseFrom(start: SeatId): SeatId[] {
  return [0, 1, 2, 3].map(offset => ((start + offset) % 4) as SeatId)
}

function roundTo10(n: number, minStep: number): number {
  return Math.max(minStep, Math.round(n / 10) * 10)
}

export function isBettingPhase(phase: SeotdaPhase): boolean {
  return phase === 'BETTING_1' || phase === 'BETTING_2'
}

export function seotdaActionIncrement(round: SeotdaRound, action: SeotdaBetAction): number {
  const maxExtra = Math.max(0, round.maxContribution - round.currentTarget)
  if (maxExtra <= 0) return 0
  switch (action) {
    case 'PPING':
      return Math.min(round.ante, maxExtra)
    case 'QUARTER':
      return Math.min(roundTo10(round.pot * 0.25, round.ante), maxExtra)
    case 'HALF':
      return Math.min(roundTo10(round.pot * 0.5, round.ante), maxExtra)
    case 'DDADANG':
      return Math.min(roundTo10(Math.max(round.ante, round.lastBetDelta) * 2, round.ante * 2), maxExtra)
    default:
      return 0
  }
}

export function actionCost(round: SeotdaRound, seatId: SeatId, action: SeotdaBetAction): number {
  const seat = round.seats[seatId]
  const toCall = Math.max(0, round.currentTarget - seat.committed)
  if (action === 'CHECK' || action === 'FOLD') return 0
  if (action === 'CALL') return toCall
  return toCall + seotdaActionIncrement(round, action)
}

export function allowedSeotdaActions(round: SeotdaRound, seatId: SeatId): SeotdaBetAction[] {
  if (!isBettingPhase(round.phase) || round.turnSeat !== seatId) return []
  const seat = round.seats[seatId]
  if (seat.folded) return []
  const toCall = Math.max(0, round.currentTarget - seat.committed)
  const maxExtra = Math.max(0, round.maxContribution - round.currentTarget)
  const canRaise = round.raiseCount < SEOTDA_CONFIG.maxRaisesPerStage && maxExtra > 0

  const actions: SeotdaBetAction[] = []
  if (toCall === 0) {
    actions.push('CHECK')
    if (canRaise) {
      const ppingInc = seotdaActionIncrement(round, 'PPING')
      const quarterInc = seotdaActionIncrement(round, 'QUARTER')
      const halfInc = seotdaActionIncrement(round, 'HALF')
      if (ppingInc > 0 && seat.budgetRemaining >= ppingInc) actions.push('PPING')
      if (quarterInc > ppingInc && seat.budgetRemaining >= quarterInc) actions.push('QUARTER')
      if (halfInc > 0 && halfInc !== ppingInc && halfInc !== quarterInc && seat.budgetRemaining >= halfInc) {
        actions.push('HALF')
      }
    }
  } else {
    if (seat.budgetRemaining >= toCall) actions.push('CALL')
    if (canRaise) {
      const quarterInc = seotdaActionIncrement(round, 'QUARTER')
      const halfInc = seotdaActionIncrement(round, 'HALF')
      const ddadangInc = seotdaActionIncrement(round, 'DDADANG')
      if (quarterInc > 0 && seat.budgetRemaining >= toCall + quarterInc) actions.push('QUARTER')
      if (halfInc > 0 && halfInc !== quarterInc && seat.budgetRemaining >= toCall + halfInc) actions.push('HALF')
      if (ddadangInc > 0 && ddadangInc !== halfInc && ddadangInc !== quarterInc && seat.budgetRemaining >= toCall + ddadangInc) {
        actions.push('DDADANG')
      }
    }
  }
  actions.push('FOLD')
  return actions
}

export function resolvedSeatHand(seat: SeotdaSeatState): [SeotdaCard, SeotdaCard] {
  if (seat.cards.length >= 3) {
    if (seat.selectedPair) {
      const [i, j] = seat.selectedPair
      if (i !== j && seat.cards[i] && seat.cards[j]) {
        return [seat.cards[i]!, seat.cards[j]!]
      }
    }
    return bestPairFrom3([seat.cards[0]!, seat.cards[1]!, seat.cards[2]!], false).cards
  }
  return [seat.cards[0]!, seat.cards[1]!]
}

export type SeotdaStartResult = {
  round: SeotdaRound
  walletDelta: number // -8A
}

export function startSeotdaRound(
  id: string,
  ante: number,
  leadSeat: SeatId,
  mode: SeotdaMode = '2card',
  seed?: PrngState,
): SeotdaStartResult {
  const initialPrng = seed !== undefined ? seedPrng(seed) : randomSeed()
  const shuffled = shuffleWithPrng(SEOTDA_DECK, initialPrng)
  const order = clockwiseFrom(leadSeat)
  const initialCount = mode === '3card' ? 2 : 1
  const dealt: Record<SeatId, SeotdaCard[]> = { 0: [], 1: [], 2: [], 3: [] }
  let cursor = 0
  for (let r = 0; r < initialCount; r++) {
    for (const sid of order) {
      dealt[sid].push(shuffled.items[cursor++]!)
    }
  }

  const maxContribution = seotdaMaxContribution(ante)
  const seats = SEOTDA_SEATS.map(meta => ({
    id: meta.id,
    role: meta.role,
    name: meta.name,
    cards: dealt[meta.id],
    selectedPair: null,
    committed: ante,
    budgetRemaining: maxContribution - ante,
    folded: false,
    lastAction: null,
    lastPaid: 0,
    aggressionLevel: 0 as 0 | 1 | 2,
    bluffedThisRound: false,
  })) as [SeotdaSeatState, SeotdaSeatState, SeotdaSeatState, SeotdaSeatState]

  const round: SeotdaRound = {
    id,
    rulesVersion: SEOTDA_RULES_VERSION,
    mode,
    phase: 'BETTING_1',
    ante,
    maxContribution,
    leadSeat,
    turnSeat: leadSeat,
    pendingSeats: [...order],
    currentTarget: ante,
    lastBetDelta: ante,
    raiseCount: 0,
    pot: ante * 4,
    rematchCount: 0,
    prngState: shuffled.next,
    deck: shuffled.items,
    deckCursor: cursor,
    seats,
    log: [],
    rematchNotice: null,
    settlement: null,
  }
  return { round, walletDelta: -maxContribution }
}

function isAggressiveAction(a: SeotdaBetAction): boolean {
  return a === 'PPING' || a === 'QUARTER' || a === 'HALF' || a === 'DDADANG'
}

function buildLearningInput(
  round: SeotdaRound,
  shares: Record<SeatId, number>,
  evals: Record<number, SeotdaHandEval>,
  revealed: boolean,
): RoundLearningInput {
  let playerAgg = 0
  let playerPass = 0
  let playerFacedBet = false
  let playerFoldedToBet = false
  let targetAtLog = round.ante
  const committedSoFar: Record<SeatId, number> = { 0: round.ante, 1: round.ante, 2: round.ante, 3: round.ante }

  for (const entry of round.log) {
    const toCallBefore = Math.max(0, targetAtLog - committedSoFar[entry.seat])
    if (entry.seat === 0) {
      if (toCallBefore > 0) {
        playerFacedBet = true
        if (entry.action === 'FOLD') playerFoldedToBet = true
      }
      if (isAggressiveAction(entry.action)) playerAgg++
      else if (entry.action === 'CALL' || entry.action === 'CHECK') playerPass++
    }
    committedSoFar[entry.seat] += entry.paid
    if (committedSoFar[entry.seat] > targetAtLog) targetAtLog = committedSoFar[entry.seat]
  }

  const player = round.seats[0]
  const playerShowdownStrength = revealed && !player.folded && evals[0] ? seotdaStrength01(evals[0]!) : null

  const npcs: NpcRoundObservation[] = ([1, 2, 3] as const).map(sid => {
    const seat = round.seats[sid]
    const netChips = shares[sid] - seat.committed
    let raisedCount = 0
    let calledCount = 0
    for (const entry of round.log) {
      if (entry.seat !== sid) continue
      if (isAggressiveAction(entry.action)) raisedCount++
      else if (entry.action === 'CALL') calledCount++
    }
    return {
      persona: seat.role as NpcPersona,
      netUnits: netChips / Math.max(1, round.ante),
      raisedCount,
      calledCount,
      folded: seat.folded,
      wasBluffing: seat.bluffedThisRound === true,
    }
  })

  return {
    playerVoluntaryIn: player.committed > round.ante || (!player.folded && playerPass > 0),
    playerAggressiveActions: playerAgg,
    playerPassiveActions: playerPass,
    playerFacedBet,
    playerFoldedToBet,
    playerShowdownStrength,
    npcs,
  }
}

function finalizeRound(
  section: SeotdaSection,
  round: SeotdaRound,
  outcome: {
    outcome: 'winner' | 'split'
    winners: SeatId[]
    reason: SeotdaSettlement['reason']
    winningRank: number
    evals: Record<number, SeotdaHandEval>
  },
  revealed: boolean,
  now: number,
): { walletDelta: number; learning: RoundLearningInput } {
  const shares = distributePot(round.pot, outcome.winners, round.leadSeat)
  const player = round.seats[0]
  const playerRefund = player.budgetRemaining
  const playerPayout = shares[0]
  const playerNet = playerPayout - player.committed
  const evals = revealed ? outcome.evals : {}

  round.phase = 'SETTLED'
  round.turnSeat = null
  round.pendingSeats = []
  round.rematchNotice = null
  round.settlement = {
    revealed,
    reason: outcome.reason,
    winners: [...outcome.winners],
    shares,
    evals,
    playerRefund,
    playerPayout,
    playerNet,
    settledAt: now,
  }

  section.nextLeadSeat = ((round.leadSeat + 1) % 4) as SeatId
  section.stats.played++
  if (player.folded) section.stats.folds++
  if (outcome.outcome === 'split' && outcome.winners.includes(0)) section.stats.splits++
  else if (outcome.winners.includes(0)) section.stats.wins++
  else section.stats.losses++

  section.recentRounds = [
    ...section.recentRounds.slice(-99),
    {
      id: round.id,
      mode: round.mode,
      ante: round.ante,
      pot: round.pot,
      rematchCount: round.rematchCount,
      playerCommitted: player.committed,
      playerPayout,
      playerNet,
      winners: [...outcome.winners],
      reason: outcome.reason,
      settledAt: now,
    },
  ]

  const learning = buildLearningInput(round, shares, evals, revealed)
  return { walletDelta: playerRefund + playerPayout, learning }
}

function evaluateBoard(
  section: SeotdaSection,
  round: SeotdaRound,
  now: number,
): { walletDelta: number; learning: RoundLearningInput | null } {
  const active = round.seats.filter(s => !s.folded)
  if (active.length === 1) {
    const sole = active[0]!
    return finalizeRound(
      section,
      round,
      { outcome: 'winner', winners: [sole.id], reason: 'fold_win', winningRank: 0, evals: {} },
      false,
      now,
    )
  }
  const entries: ShowdownEntry[] = active.map(s => ({ seat: s.id, hand: resolvedSeatHand(s) }))
  const res = resolveSeotdaShowdown(entries, round.rematchCount, SEOTDA_CONFIG.maxRematches)
  if (res.outcome === 'rematch') {
    round.phase = 'REMATCH_READY'
    round.turnSeat = null
    round.pendingSeats = []
    round.rematchNotice = {
      reason: res.reason,
      triggers: res.triggers,
      tiedSeats: res.tiedSeats,
      comparedRank: res.comparedRank,
      evals: res.evals,
      survivors: active.map(s => s.id),
    }
    return { walletDelta: 0, learning: null }
  }
  return finalizeRound(section, round, res, true, now)
}

function advanceStageOrShowdown(
  section: SeotdaSection,
  round: SeotdaRound,
  now: number,
): { walletDelta: number; learning: RoundLearningInput | null } {
  const survivorsClockwise = clockwiseFrom(round.leadSeat).filter(id => !round.seats[id].folded)
  if (survivorsClockwise.length === 1) {
    return evaluateBoard(section, round, now)
  }

  if (round.phase === 'BETTING_1') {
    // Deal the final card (2nd card in 2card mode, 3rd card in 3card mode) to each surviving seat.
    for (const sid of survivorsClockwise) {
      const card = round.deck[round.deckCursor++]
      if (!card) throw new Error('Seotda deck exhausted')
      round.seats[sid].cards.push(card)
      round.seats[sid].lastAction = null
      round.seats[sid].lastPaid = 0
    }
    round.phase = 'BETTING_2'
    round.raiseCount = 0
    round.lastBetDelta = round.ante
    round.pendingSeats = [...survivorsClockwise]
    round.turnSeat = survivorsClockwise[0] ?? null
    // If all seats already hit maxContribution in stage 1, proceed directly to showdown/selection.
    if (round.currentTarget >= round.maxContribution) {
      return finishStage2(section, round, now)
    }
    return { walletDelta: 0, learning: null }
  }

  return finishStage2(section, round, now)
}

function finishStage2(
  section: SeotdaSection,
  round: SeotdaRound,
  now: number,
): { walletDelta: number; learning: RoundLearningInput | null } {
  const active = round.seats.filter(s => !s.folded)
  if (active.length === 1) return evaluateBoard(section, round, now)

  if (round.mode === '3card') {
    const anyHeavy = active.some(s => s.aggressionLevel >= 2)
    for (const s of active) {
      if (s.id !== 0 && s.cards.length === 3) {
        s.selectedPair = bestPairFrom3([s.cards[0]!, s.cards[1]!, s.cards[2]!], anyHeavy).pair
      }
    }
    // Let surviving human player choose which 2 of 3 cards to play.
    if (!round.seats[0].folded && round.seats[0].cards.length === 3) {
      round.phase = 'SELECT_PAIR'
      round.turnSeat = 0
      round.pendingSeats = []
      return { walletDelta: 0, learning: null }
    }
  }

  return evaluateBoard(section, round, now)
}

export function applySeotdaSeatAction(
  section: SeotdaSection,
  seatId: SeatId,
  action: SeotdaBetAction,
  now: number,
  wasBluffing = false,
): SeotdaStepResult {
  const round = section.round
  if (!round || !isBettingPhase(round.phase) || round.turnSeat !== seatId) {
    return { applied: false, walletDelta: 0, learning: null }
  }
  const allowed = allowedSeotdaActions(round, seatId)
  if (!allowed.includes(action)) return { applied: false, walletDelta: 0, learning: null }

  const seat = round.seats[seatId]
  const cost = actionCost(round, seatId, action)
  if (cost > seat.budgetRemaining) return { applied: false, walletDelta: 0, learning: null }

  const increment = seotdaActionIncrement(round, action)
  seat.budgetRemaining -= cost
  seat.committed += cost
  round.pot += cost
  seat.lastAction = action
  seat.lastPaid = cost
  if (wasBluffing) seat.bluffedThisRound = true

  const stage: 1 | 2 = round.phase === 'BETTING_1' ? 1 : 2
  if (action === 'FOLD') {
    seat.folded = true
    round.pendingSeats = round.pendingSeats.filter(id => id !== seatId)
  } else if (isAggressiveAction(action)) {
    round.currentTarget += increment
    round.lastBetDelta = increment
    round.raiseCount++
    const level: 1 | 2 = action === 'HALF' || action === 'DDADANG' ? 2 : 1
    if (level > seat.aggressionLevel) seat.aggressionLevel = level
    round.pendingSeats = clockwiseFrom(((seatId + 1) % 4) as SeatId).filter(
      id => id !== seatId && !round.seats[id].folded,
    )
  } else {
    round.pendingSeats = round.pendingSeats.filter(id => id !== seatId)
  }

  round.log.push({ stage, seat: seatId, action, paid: cost, potAfter: round.pot })

  const active = round.seats.filter(s => !s.folded)
  if (active.length === 1) {
    const res = evaluateBoard(section, round, now)
    return { applied: true, walletDelta: res.walletDelta, learning: res.learning }
  }

  const allMatched = active.every(s => s.committed === round.currentTarget)
  if (round.pendingSeats.length === 0 && allMatched) {
    const res = advanceStageOrShowdown(section, round, now)
    return { applied: true, walletDelta: res.walletDelta, learning: res.learning }
  }

  const next = clockwiseFrom(((seatId + 1) % 4) as SeatId).find(id => round.pendingSeats.includes(id)) ?? null
  round.turnSeat = next
  return { applied: true, walletDelta: 0, learning: null }
}

export function selectSeotdaPair(
  section: SeotdaSection,
  pair: [number, number],
  now: number,
): SeotdaStepResult {
  const round = section.round
  if (!round || round.phase !== 'SELECT_PAIR' || round.seats[0].folded || round.seats[0].cards.length < 3) {
    return { applied: false, walletDelta: 0, learning: null }
  }
  const [a, b] = pair
  if (!Number.isInteger(a) || !Number.isInteger(b) || a === b || a < 0 || a > 2 || b < 0 || b > 2) {
    return { applied: false, walletDelta: 0, learning: null }
  }
  round.seats[0].selectedPair = a < b ? [a, b] : [b, a]
  const res = evaluateBoard(section, round, now)
  return { applied: true, walletDelta: res.walletDelta, learning: res.learning }
}

export function stepSeotdaNpc(
  section: SeotdaSection,
  now: number,
  aiMemory?: AdaptiveAiMemory,
  samples?: number,
): SeotdaStepResult {
  const round = section.round
  if (!round || !isBettingPhase(round.phase) || round.turnSeat === null || round.turnSeat === 0) {
    return { applied: false, walletDelta: 0, learning: null }
  }
  const seat = round.seats[round.turnSeat]
  const allowed = allowedSeotdaActions(round, seat.id)
  if (!allowed.length) return { applied: false, walletDelta: 0, learning: null }

  const opponents: SeotdaPublicOpponent[] = round.seats
    .filter(s => s.id !== seat.id && !s.folded)
    .map(s => ({ seatId: s.id, aggressionLevel: s.aggressionLevel }))

  const actionCosts: Partial<Record<SeotdaBetAction, number>> = {}
  for (const act of allowed) actionCosts[act] = actionCost(round, seat.id, act)

  const decision = decideSeotdaNpcAction({
    seatId: seat.id,
    persona: seat.role as NpcPersona,
    mode: round.mode,
    stage: round.phase === 'BETTING_1' ? 1 : 2,
    myCards: seat.cards,
    opponents,
    pot: round.pot,
    toCall: Math.max(0, round.currentTarget - seat.committed),
    ante: round.ante,
    allowedActions: allowed,
    actionCosts,
    prngState: round.prngState,
    aiMemory: aiMemory ?? defaultAiMemory(),
    samples,
  })
  round.prngState = decision.prngState
  return applySeotdaSeatAction(section, seat.id, decision.action, now, decision.wasBluffing)
}

export function confirmSeotdaRematch(
  section: SeotdaSection,
  now: number,
): SeotdaStepResult {
  const round = section.round
  if (!round || round.phase !== 'REMATCH_READY' || !round.rematchNotice) {
    return { applied: false, walletDelta: 0, learning: null }
  }
  if (round.rematchCount >= SEOTDA_CONFIG.maxRematches) {
    return { applied: false, walletDelta: 0, learning: null }
  }
  const shuffled = shuffleWithPrng(SEOTDA_DECK, round.prngState)
  round.prngState = shuffled.next
  const survivors = clockwiseFrom(round.leadSeat).filter(id => !round.seats[id].folded)
  for (let i = 0; i < survivors.length; i++) {
    const sid = survivors[i]!
    round.seats[sid].cards = [shuffled.items[i]!, shuffled.items[i + survivors.length]!]
    round.seats[sid].selectedPair = [0, 1]
  }
  round.rematchCount++
  section.stats.rematches++
  round.rematchNotice = null
  const res = evaluateBoard(section, round, now)
  return { applied: true, walletDelta: res.walletDelta, learning: res.learning }
}

// Allowed ONLY after the player has folded; executes exact same NPC + rematch path deterministically.
export function fastForwardSeotda(
  section: SeotdaSection,
  now: number,
  aiMemory?: AdaptiveAiMemory,
  samples?: number,
): SeotdaStepResult {
  const round = section.round
  if (!round || !round.seats[0].folded || round.phase === 'SETTLED') {
    return { applied: false, walletDelta: 0, learning: null }
  }
  let totalDelta = 0
  let learning: RoundLearningInput | null = null
  let guard = 0
  const phase = (): SeotdaPhase => round.phase
  while (phase() !== 'SETTLED' && guard++ < 96) {
    if (isBettingPhase(phase())) {
      const res = stepSeotdaNpc(section, now, aiMemory, samples)
      if (!res.applied) break
      totalDelta += res.walletDelta
      if (res.learning) learning = res.learning
    } else if (phase() === 'REMATCH_READY') {
      const res = confirmSeotdaRematch(section, now)
      if (!res.applied) break
      totalDelta += res.walletDelta
      if (res.learning) learning = res.learning
    } else {
      break
    }
  }
  return { applied: phase() === 'SETTLED', walletDelta: totalDelta, learning }
}
