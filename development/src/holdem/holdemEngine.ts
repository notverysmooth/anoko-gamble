import {
  defaultAiMemory,
  type AdaptiveAiMemory,
  type NpcRoundObservation,
  type RoundLearningInput,
} from '../ai/adaptiveAi'
import type { MobOutfit } from '../mob/mobWardrobe'
import { randomSeed, seedPrng, shuffleWithPrng, type PrngState } from '../seotda/prng'
import { decideHoldemNpcAction, type HoldemBetAction, type HoldemPublicOpponent, type HoldemStreet } from './holdemAi'
import {
  distributeHoldemPot,
  evaluateHoldemCards,
  HOLDEM_CONFIG,
  HOLDEM_RULES_VERSION,
  holdemStrength01,
  POKER_DECK,
  SEOTDA_SEATS,
  type HoldemEval,
  type NpcPersona,
  type PokerCard,
  type SeatId,
  type SeatRole,
} from './holdemRules'

export type HoldemPhase = HoldemStreet | 'SETTLED'

export type HoldemSeatState = {
  id: SeatId
  role: SeatRole
  name: string
  hole: [PokerCard, PokerCard]
  committed: number // total chips put in across entire hand
  streetCommitted: number // chips put in on current street
  budgetRemaining: number
  folded: boolean
  lastAction: HoldemBetAction | null
  lastPaid: number
  aggressionLevel: 0 | 1 | 2
  bluffedThisRound?: boolean
}

export type HoldemActionRecord = {
  street: HoldemStreet
  seat: SeatId
  action: HoldemBetAction
  paid: number
  potAfter: number
}

export type HoldemSettlement = {
  revealed: boolean
  reason: 'fold_win' | 'showdown' | 'split'
  winners: SeatId[]
  shares: Record<SeatId, number>
  evals: Record<number, HoldemEval>
  playerRefund: number
  playerPayout: number
  playerNet: number
  settledAt: number
}

export type HoldemRound = {
  id: string
  rulesVersion: string
  phase: HoldemPhase
  bb: number
  sb: number
  maxContribution: number // 10 BB
  dealerSeat: SeatId
  sbSeat: SeatId
  bbSeat: SeatId
  turnSeat: SeatId | null
  pendingSeats: SeatId[]
  streetTarget: number
  raiseCount: number
  pot: number
  prngState: PrngState
  deck: PokerCard[]
  deckCursor: number
  community: PokerCard[]
  seats: [HoldemSeatState, HoldemSeatState, HoldemSeatState, HoldemSeatState]
  log: HoldemActionRecord[]
  settlement: HoldemSettlement | null
  playerName?: string
  playerOutfit?: MobOutfit
  npcSnapshots?: Record<2 | 3, {
    id: string
    name: string
    outfit: MobOutfit
    chipsBefore: number
    chipsAfter?: number
    busted?: boolean
  }>
}

export type HoldemSummary = {
  id: string
  bb: number
  pot: number
  playerCommitted: number
  playerPayout: number
  playerNet: number
  winners: SeatId[]
  reason: HoldemSettlement['reason']
  winningHand: string | null
  settledAt: number
}

export type HoldemStats = {
  played: number
  wins: number
  splits: number
  losses: number
  folds: number
  bestPot: number
}

export type HoldemSection = {
  nextDealerSeat: SeatId
  round: HoldemRound | null
  stats: HoldemStats
  recentRounds: HoldemSummary[]
}

export type HoldemStepResult = {
  applied: boolean
  walletDelta: number
  learning: RoundLearningInput | null
}

export function defaultHoldemSection(): HoldemSection {
  return {
    nextDealerSeat: 0,
    round: null,
    stats: { played: 0, wins: 0, splits: 0, losses: 0, folds: 0, bestPot: 0 },
    recentRounds: [],
  }
}

export function holdemMaxContribution(bb: number): number {
  return bb * HOLDEM_CONFIG.stackMultiplier
}

export function validHoldemBb(bb: number, wallet: number, betCap: number): boolean {
  if (!Number.isInteger(bb) || !HOLDEM_CONFIG.bbOptions.includes(bb)) return false
  const reserve = holdemMaxContribution(bb)
  return reserve <= wallet && reserve <= betCap
}

function clockwiseFrom(start: SeatId): SeatId[] {
  return [0, 1, 2, 3].map(offset => ((start + offset) % 4) as SeatId)
}

function roundTo5(n: number, minStep: number): number {
  return Math.max(minStep, Math.round(n / 5) * 5)
}

function maxStreetExtra(round: HoldemRound): number {
  // Ensure every surviving seat has enough remaining budget to match the new streetTarget.
  let minRemainingAboveTarget = round.maxContribution
  for (const s of round.seats) {
    if (s.folded) continue
    const toCall = Math.max(0, round.streetTarget - s.streetCommitted)
    const availAfterCall = Math.max(0, s.budgetRemaining - toCall)
    if (availAfterCall < minRemainingAboveTarget) minRemainingAboveTarget = availAfterCall
  }
  return minRemainingAboveTarget
}

export function holdemActionIncrement(round: HoldemRound, action: HoldemBetAction): number {
  const cap = maxStreetExtra(round)
  if (cap <= 0) return 0
  switch (action) {
    case 'BET_SMALL':
      return Math.min(round.bb, cap)
    case 'BET_HALF':
      return Math.min(roundTo5(round.pot * 0.5, round.bb), cap)
    case 'BET_POT':
      return Math.min(roundTo5(round.pot, round.bb * 2), cap)
    default:
      return 0
  }
}

export function holdemActionCost(round: HoldemRound, seatId: SeatId, action: HoldemBetAction): number {
  const seat = round.seats[seatId]
  const toCall = Math.max(0, round.streetTarget - seat.streetCommitted)
  if (action === 'CHECK' || action === 'FOLD') return 0
  if (action === 'CALL') return toCall
  return toCall + holdemActionIncrement(round, action)
}

export function allowedHoldemActions(round: HoldemRound, seatId: SeatId): HoldemBetAction[] {
  if (round.phase === 'SETTLED' || round.turnSeat !== seatId) return []
  const seat = round.seats[seatId]
  if (seat.folded) return []
  const toCall = Math.max(0, round.streetTarget - seat.streetCommitted)
  const cap = maxStreetExtra(round)
  const canRaise = round.raiseCount < HOLDEM_CONFIG.maxRaisesPerStreet && cap > 0

  const actions: HoldemBetAction[] = []
  if (toCall === 0) {
    actions.push('CHECK')
  } else if (seat.budgetRemaining >= toCall) {
    actions.push('CALL')
  }
  if (canRaise) {
    const sm = holdemActionIncrement(round, 'BET_SMALL')
    const hf = holdemActionIncrement(round, 'BET_HALF')
    const pt = holdemActionIncrement(round, 'BET_POT')
    if (sm > 0 && seat.budgetRemaining >= toCall + sm) actions.push('BET_SMALL')
    if (hf > 0 && hf !== sm && seat.budgetRemaining >= toCall + hf) actions.push('BET_HALF')
    if (pt > 0 && pt !== hf && pt !== sm && seat.budgetRemaining >= toCall + pt) actions.push('BET_POT')
  }
  actions.push('FOLD')
  return actions
}

export function startHoldemRound(
  id: string,
  bb: number,
  dealerSeat: SeatId,
  seed?: PrngState,
): { round: HoldemRound; walletDelta: number } {
  const initialPrng = seed !== undefined ? seedPrng(seed) : randomSeed()
  const shuffled = shuffleWithPrng(POKER_DECK, initialPrng)
  const sb = Math.floor(bb / 2)
  const sbSeat = ((dealerSeat + 1) % 4) as SeatId
  const bbSeat = ((dealerSeat + 2) % 4) as SeatId
  const utgSeat = ((dealerSeat + 3) % 4) as SeatId
  const maxContribution = holdemMaxContribution(bb)

  const order = clockwiseFrom(sbSeat)
  const holes: Record<SeatId, [PokerCard, PokerCard]> = {
    0: [shuffled.items[0]!, shuffled.items[1]!],
    1: [shuffled.items[0]!, shuffled.items[1]!],
    2: [shuffled.items[0]!, shuffled.items[1]!],
    3: [shuffled.items[0]!, shuffled.items[1]!],
  }
  for (let i = 0; i < 4; i++) {
    const sid = order[i]!
    holes[sid] = [shuffled.items[i]!, shuffled.items[i + 4]!]
  }

  const seats = SEOTDA_SEATS.map(meta => {
    const blind = meta.id === sbSeat ? sb : meta.id === bbSeat ? bb : 0
    return {
      id: meta.id,
      role: meta.role,
      name: meta.name,
      hole: holes[meta.id],
      committed: blind,
      streetCommitted: blind,
      budgetRemaining: maxContribution - blind,
      folded: false,
      lastAction: null,
      lastPaid: blind,
      aggressionLevel: 0 as 0 | 1 | 2,
      bluffedThisRound: false,
    }
  }) as [HoldemSeatState, HoldemSeatState, HoldemSeatState, HoldemSeatState]

  const round: HoldemRound = {
    id,
    rulesVersion: HOLDEM_RULES_VERSION,
    phase: 'PREFLOP',
    bb,
    sb,
    maxContribution,
    dealerSeat,
    sbSeat,
    bbSeat,
    turnSeat: utgSeat,
    pendingSeats: clockwiseFrom(utgSeat),
    streetTarget: bb,
    raiseCount: 0,
    pot: sb + bb,
    prngState: shuffled.next,
    deck: shuffled.items,
    deckCursor: 8,
    community: [],
    seats,
    log: [],
    settlement: null,
  }
  return { round, walletDelta: -maxContribution }
}

function isAggressiveHoldem(a: HoldemBetAction): boolean {
  return a === 'BET_SMALL' || a === 'BET_HALF' || a === 'BET_POT'
}

function buildHoldemLearning(
  round: HoldemRound,
  shares: Record<SeatId, number>,
  evals: Record<number, HoldemEval>,
  revealed: boolean,
): RoundLearningInput {
  let playerAgg = 0
  let playerPass = 0
  let playerFacedBet = false
  let playerFoldedToBet = false

  // Track street-by-street target accurately from log.
  let curStreet: HoldemStreet = 'PREFLOP'
  let target = round.bb
  const sComm: Record<SeatId, number> = {
    0: round.sbSeat === 0 ? round.sb : round.bbSeat === 0 ? round.bb : 0,
    1: round.sbSeat === 1 ? round.sb : round.bbSeat === 1 ? round.bb : 0,
    2: round.sbSeat === 2 ? round.sb : round.bbSeat === 2 ? round.bb : 0,
    3: round.sbSeat === 3 ? round.sb : round.bbSeat === 3 ? round.bb : 0,
  }

  for (const entry of round.log) {
    if (entry.street !== curStreet) {
      curStreet = entry.street
      target = 0
      sComm[0] = 0; sComm[1] = 0; sComm[2] = 0; sComm[3] = 0
    }
    const toCall = Math.max(0, target - sComm[entry.seat])
    if (entry.seat === 0) {
      if (toCall > 0) {
        playerFacedBet = true
        if (entry.action === 'FOLD') playerFoldedToBet = true
      }
      if (isAggressiveHoldem(entry.action)) playerAgg++
      else if (entry.action === 'CALL' || entry.action === 'CHECK') playerPass++
    }
    sComm[entry.seat] += entry.paid
    if (sComm[entry.seat] > target) target = sComm[entry.seat]
  }

  const player = round.seats[0]
  const playerBlind = round.sbSeat === 0 ? round.sb : round.bbSeat === 0 ? round.bb : 0
  const playerShowdownStrength = revealed && !player.folded && evals[0]
    ? holdemStrength01(evals[0]!.score)
    : null

  const npcs: NpcRoundObservation[] = ([1, 2, 3] as const).map(sid => {
    const seat = round.seats[sid]
    const netChips = shares[sid] - seat.committed
    let raisedCount = 0
    let calledCount = 0
    for (const entry of round.log) {
      if (entry.seat !== sid) continue
      if (isAggressiveHoldem(entry.action)) raisedCount++
      else if (entry.action === 'CALL') calledCount++
    }
    return {
      persona: seat.role as NpcPersona,
      netUnits: netChips / Math.max(1, round.bb),
      raisedCount,
      calledCount,
      folded: seat.folded,
      wasBluffing: seat.bluffedThisRound === true,
    }
  })

  return {
    playerVoluntaryIn: player.committed > playerBlind,
    playerAggressiveActions: playerAgg,
    playerPassiveActions: playerPass,
    playerFacedBet,
    playerFoldedToBet,
    playerShowdownStrength,
    npcs,
  }
}

function settleHoldem(
  section: HoldemSection,
  round: HoldemRound,
  now: number,
): { walletDelta: number; learning: RoundLearningInput } {
  const active = round.seats.filter(s => !s.folded)
  const firstLeft = ((round.dealerSeat + 1) % 4) as SeatId

  let winners: SeatId[]
  let reason: HoldemSettlement['reason']
  let revealed: boolean
  const evals: Record<number, HoldemEval> = {}

  if (active.length === 1) {
    winners = [active[0]!.id]
    reason = 'fold_win'
    revealed = false
  } else {
    revealed = true
    let bestScore = -1
    for (const s of active) {
      const ev = evaluateHoldemCards([...s.hole, ...round.community])
      evals[s.id] = ev
      if (ev.score > bestScore) bestScore = ev.score
    }
    winners = active.filter(s => evals[s.id]!.score === bestScore).map(s => s.id)
    reason = winners.length > 1 ? 'split' : 'showdown'
  }

  const shares = distributeHoldemPot(round.pot, winners, firstLeft)
  const player = round.seats[0]
  const playerRefund = player.budgetRemaining
  const playerPayout = shares[0]
  const playerNet = playerPayout - player.committed

  round.phase = 'SETTLED'
  round.turnSeat = null
  round.pendingSeats = []
  round.settlement = {
    revealed,
    reason,
    winners,
    shares,
    evals,
    playerRefund,
    playerPayout,
    playerNet,
    settledAt: now,
  }

  section.nextDealerSeat = ((round.dealerSeat + 1) % 4) as SeatId
  section.stats.played++
  if (player.folded) section.stats.folds++
  if (winners.includes(0) && winners.length > 1) section.stats.splits++
  else if (winners.includes(0)) section.stats.wins++
  else section.stats.losses++
  if (playerPayout > section.stats.bestPot) section.stats.bestPot = playerPayout

  const winningHand = revealed && winners[0] !== undefined ? (evals[winners[0]!]?.detail ?? null) : null
  section.recentRounds = [
    ...section.recentRounds.slice(-99),
    {
      id: round.id,
      bb: round.bb,
      pot: round.pot,
      playerCommitted: player.committed,
      playerPayout,
      playerNet,
      winners,
      reason,
      winningHand,
      settledAt: now,
    },
  ]

  const learning = buildHoldemLearning(round, shares, evals, revealed)
  return { walletDelta: playerRefund + playerPayout, learning }
}

function advanceStreetOrSettle(
  section: HoldemSection,
  round: HoldemRound,
  now: number,
): { walletDelta: number; learning: RoundLearningInput | null } {
  const active = round.seats.filter(s => !s.folded)
  if (active.length === 1) return settleHoldem(section, round, now)

  if (round.phase === 'RIVER') {
    return settleHoldem(section, round, now)
  }

  const nextStreet: HoldemStreet =
    round.phase === 'PREFLOP' ? 'FLOP' : round.phase === 'FLOP' ? 'TURN' : 'RIVER'
  const dealCount = nextStreet === 'FLOP' ? 3 : 1
  for (let i = 0; i < dealCount; i++) {
    const card = round.deck[round.deckCursor++]
    if (!card) throw new Error('Holdem deck exhausted')
    round.community.push(card)
  }

  round.phase = nextStreet
  round.streetTarget = 0
  round.raiseCount = 0
  for (const s of round.seats) {
    s.streetCommitted = 0
    if (!s.folded) {
      s.lastAction = null
      s.lastPaid = 0
    }
  }

  // If everyone is already capped at maxContribution, deal straight through to showdown.
  if (maxStreetExtra(round) <= 0) {
    return advanceStreetOrSettle(section, round, now)
  }

  const survivorsClockwise = clockwiseFrom(((round.dealerSeat + 1) % 4) as SeatId).filter(
    id => !round.seats[id].folded,
  )
  round.pendingSeats = survivorsClockwise
  round.turnSeat = survivorsClockwise[0] ?? null
  return { walletDelta: 0, learning: null }
}

export function applyHoldemSeatAction(
  section: HoldemSection,
  seatId: SeatId,
  action: HoldemBetAction,
  now: number,
  wasBluffing = false,
): HoldemStepResult {
  const round = section.round
  if (!round || round.phase === 'SETTLED' || round.turnSeat !== seatId) {
    return { applied: false, walletDelta: 0, learning: null }
  }
  const allowed = allowedHoldemActions(round, seatId)
  if (!allowed.includes(action)) return { applied: false, walletDelta: 0, learning: null }

  const seat = round.seats[seatId]
  const cost = holdemActionCost(round, seatId, action)
  if (cost > seat.budgetRemaining) return { applied: false, walletDelta: 0, learning: null }

  const increment = holdemActionIncrement(round, action)
  seat.budgetRemaining -= cost
  seat.committed += cost
  seat.streetCommitted += cost
  round.pot += cost
  seat.lastAction = action
  seat.lastPaid = cost
  if (wasBluffing) seat.bluffedThisRound = true

  const street = round.phase
  if (action === 'FOLD') {
    seat.folded = true
    round.pendingSeats = round.pendingSeats.filter(id => id !== seatId)
  } else if (isAggressiveHoldem(action)) {
    round.streetTarget += increment
    round.raiseCount++
    const level: 1 | 2 = action === 'BET_SMALL' ? 1 : 2
    if (level > seat.aggressionLevel) seat.aggressionLevel = level
    round.pendingSeats = clockwiseFrom(((seatId + 1) % 4) as SeatId).filter(
      id => id !== seatId && !round.seats[id].folded,
    )
  } else {
    round.pendingSeats = round.pendingSeats.filter(id => id !== seatId)
  }

  round.log.push({ street, seat: seatId, action, paid: cost, potAfter: round.pot })

  const active = round.seats.filter(s => !s.folded)
  if (active.length === 1) {
    const res = settleHoldem(section, round, now)
    return { applied: true, walletDelta: res.walletDelta, learning: res.learning }
  }

  const allMatched = active.every(s => s.streetCommitted === round.streetTarget)
  if (round.pendingSeats.length === 0 && allMatched) {
    const res = advanceStreetOrSettle(section, round, now)
    return { applied: true, walletDelta: res.walletDelta, learning: res.learning }
  }

  const next = clockwiseFrom(((seatId + 1) % 4) as SeatId).find(id => round.pendingSeats.includes(id)) ?? null
  round.turnSeat = next
  return { applied: true, walletDelta: 0, learning: null }
}

export function stepHoldemNpc(
  section: HoldemSection,
  now: number,
  aiMemory?: AdaptiveAiMemory,
  samples?: number,
): HoldemStepResult {
  const round = section.round
  if (!round || round.phase === 'SETTLED' || round.turnSeat === null || round.turnSeat === 0) {
    return { applied: false, walletDelta: 0, learning: null }
  }
  const seat = round.seats[round.turnSeat]
  const allowed = allowedHoldemActions(round, seat.id)
  if (!allowed.length) return { applied: false, walletDelta: 0, learning: null }

  const opponents: HoldemPublicOpponent[] = round.seats
    .filter(s => s.id !== seat.id && !s.folded)
    .map(s => ({ seatId: s.id, aggressionLevel: s.aggressionLevel }))

  const decision = decideHoldemNpcAction({
    seatId: seat.id,
    persona: seat.role as NpcPersona,
    street: round.phase,
    myHole: seat.hole,
    community: round.community,
    opponents,
    pot: round.pot,
    toCall: Math.max(0, round.streetTarget - seat.streetCommitted),
    bb: round.bb,
    allowedActions: allowed,
    prngState: round.prngState,
    aiMemory: aiMemory ?? defaultAiMemory(),
    samples,
  })
  round.prngState = decision.prngState
  return applyHoldemSeatAction(section, seat.id, decision.action, now, decision.wasBluffing)
}

export function fastForwardHoldem(
  section: HoldemSection,
  now: number,
  aiMemory?: AdaptiveAiMemory,
  samples?: number,
): HoldemStepResult {
  const round = section.round
  if (!round || !round.seats[0].folded || round.phase === 'SETTLED') {
    return { applied: false, walletDelta: 0, learning: null }
  }
  let totalDelta = 0
  let learning: RoundLearningInput | null = null
  let guard = 0
  const phase = (): HoldemPhase => round.phase
  while (phase() !== 'SETTLED' && guard++ < 120) {
    const res = stepHoldemNpc(section, now, aiMemory, samples)
    if (!res.applied) break
    totalDelta += res.walletDelta
    if (res.learning) learning = res.learning
  }
  return { applied: phase() === 'SETTLED', walletDelta: totalDelta, learning }
}
