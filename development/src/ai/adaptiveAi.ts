export type NpcPersona = 'anoko' | 'timid' | 'bluff'

export type PlayerProfile = {
  hands: number
  vpip: number
  aggression: number
  foldToBet: number
  bluffRate: number
  slowplayRate: number
}

export type NpcAdaptation = {
  hands: number
  netEma: number
  callMarginShift: number
  raiseShift: number
  bluffShift: number
}

export type AdaptiveAiMemory = {
  version: 1
  player: PlayerProfile
  npcs: Record<NpcPersona, NpcAdaptation>
}

export type NpcRoundObservation = {
  persona: NpcPersona
  netUnits: number // net chips divided by unit stake (ante or big blind)
  raisedCount: number
  calledCount: number
  folded: boolean
  wasBluffing: boolean
}

export type RoundLearningInput = {
  playerVoluntaryIn: boolean
  playerAggressiveActions: number
  playerPassiveActions: number
  playerFacedBet: boolean
  playerFoldedToBet: boolean
  playerShowdownStrength: number | null // 0..1 ONLY when player's hand was actually revealed at showdown
  npcs: NpcRoundObservation[]
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n))
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000
}

export function defaultPlayerProfile(): PlayerProfile {
  return {
    hands: 0,
    vpip: 0.55,
    aggression: 0.35,
    foldToBet: 0.35,
    bluffRate: 0.2,
    slowplayRate: 0.15,
  }
}

export function defaultNpcAdaptation(): NpcAdaptation {
  return {
    hands: 0,
    netEma: 0,
    callMarginShift: 0,
    raiseShift: 0,
    bluffShift: 0,
  }
}

export function defaultAiMemory(): AdaptiveAiMemory {
  return {
    version: 1,
    player: defaultPlayerProfile(),
    npcs: {
      anoko: defaultNpcAdaptation(),
      timid: defaultNpcAdaptation(),
      bluff: defaultNpcAdaptation(),
    },
  }
}

function numInRange(v: unknown, lo: number, hi: number): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi
}

export function validateAiMemory(raw: unknown): AdaptiveAiMemory | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  if (o.version !== 1 || !o.player || typeof o.player !== 'object' || !o.npcs || typeof o.npcs !== 'object') {
    return null
  }
  const p = o.player as Record<string, unknown>
  if (
    typeof p.hands !== 'number' || !Number.isSafeInteger(p.hands) || p.hands < 0
    || !numInRange(p.vpip, 0, 1)
    || !numInRange(p.aggression, 0, 1)
    || !numInRange(p.foldToBet, 0, 1)
    || !numInRange(p.bluffRate, 0, 1)
    || !numInRange(p.slowplayRate, 0, 1)
  ) {
    return null
  }
  const npcsRaw = o.npcs as Record<string, unknown>
  const personas: NpcPersona[] = ['anoko', 'timid', 'bluff']
  const npcs = {} as Record<NpcPersona, NpcAdaptation>
  for (const k of personas) {
    const entry = npcsRaw[k]
    if (!entry || typeof entry !== 'object') return null
    const e = entry as Record<string, unknown>
    if (
      typeof e.hands !== 'number' || !Number.isSafeInteger(e.hands) || e.hands < 0
      || !numInRange(e.netEma, -20, 20)
      || !numInRange(e.callMarginShift, -0.1, 0.1)
      || !numInRange(e.raiseShift, -0.1, 0.1)
      || !numInRange(e.bluffShift, -0.1, 0.15)
    ) {
      return null
    }
    npcs[k] = {
      hands: e.hands,
      netEma: e.netEma,
      callMarginShift: e.callMarginShift,
      raiseShift: e.raiseShift,
      bluffShift: e.bluffShift,
    }
  }
  return {
    version: 1,
    player: {
      hands: p.hands,
      vpip: p.vpip,
      aggression: p.aggression,
      foldToBet: p.foldToBet,
      bluffRate: p.bluffRate,
      slowplayRate: p.slowplayRate,
    },
    npcs,
  }
}

// Updates online opponent model + per-NPC self-adjustment strictly from PUBLIC / REVEALED round outcomes.
export function recordRoundLearning(memory: AdaptiveAiMemory, input: RoundLearningInput): AdaptiveAiMemory {
  const next: AdaptiveAiMemory = {
    version: 1,
    player: { ...memory.player },
    npcs: {
      anoko: { ...memory.npcs.anoko },
      timid: { ...memory.npcs.timid },
      bluff: { ...memory.npcs.bluff },
    },
  }

  const alpha = Math.max(0.08, 1 / (next.player.hands + 5))
  next.player.hands++
  next.player.vpip = round4(clamp(next.player.vpip * (1 - alpha) + (input.playerVoluntaryIn ? 1 : 0) * alpha, 0, 1))

  const totalAct = input.playerAggressiveActions + input.playerPassiveActions
  if (totalAct > 0) {
    const aggRatio = input.playerAggressiveActions / totalAct
    next.player.aggression = round4(clamp(next.player.aggression * (1 - alpha) + aggRatio * alpha, 0, 1))
  }

  if (input.playerFacedBet) {
    next.player.foldToBet = round4(
      clamp(next.player.foldToBet * (1 - alpha) + (input.playerFoldedToBet ? 1 : 0) * alpha, 0, 1),
    )
  }

  if (input.playerShowdownStrength !== null) {
    const sAlpha = Math.max(0.12, 1 / (next.player.hands + 4))
    if (input.playerAggressiveActions > 0) {
      const bluffed = input.playerShowdownStrength < 0.45 ? 1 : 0
      next.player.bluffRate = round4(clamp(next.player.bluffRate * (1 - sAlpha) + bluffed * sAlpha, 0, 1))
    } else if (input.playerShowdownStrength >= 0.78) {
      next.player.slowplayRate = round4(clamp(next.player.slowplayRate * (1 - sAlpha) + 1 * sAlpha, 0, 1))
    } else {
      next.player.slowplayRate = round4(clamp(next.player.slowplayRate * (1 - sAlpha), 0, 1))
    }
  }

  // Per-NPC lightweight regret/bandit adaptation based on round profit & action line.
  for (const obs of input.npcs) {
    const n = next.npcs[obs.persona]
    const nAlpha = Math.max(0.08, 1 / (n.hands + 6))
    const clampedNet = clamp(obs.netUnits, -10, 10)
    n.hands++
    n.netEma = round4(clamp(n.netEma * (1 - nAlpha) + clampedNet * nAlpha, -10, 10))

    // Small bounded policy step (keeps persona identity while adapting to table dynamics).
    const step = obs.persona === 'anoko' ? 0.012 : 0.008
    if (obs.wasBluffing) {
      n.bluffShift = round4(clamp(n.bluffShift + (clampedNet > 0 ? step : -step * 1.15), -0.06, 0.1))
    }
    if (obs.raisedCount > 0) {
      // Profitable raises lower raise threshold slightly; losing raises tighten it.
      n.raiseShift = round4(clamp(n.raiseShift + (clampedNet > 0 ? -step * 0.8 : step), -0.08, 0.08))
    } else if (obs.calledCount > 0 && !obs.folded) {
      n.callMarginShift = round4(clamp(n.callMarginShift + (clampedNet > 0 ? -step * 0.7 : step * 0.9), -0.08, 0.08))
    } else if (obs.folded && obs.persona !== 'timid') {
      // Gentle mean reversion toward neutral when folding repeatedly.
      n.callMarginShift = round4(clamp(n.callMarginShift * 0.96, -0.08, 0.08))
    }
  }

  return next
}

// Computes effective persona thresholds incorporating BOTH self-adaptation and learned player tendencies.
export function effectivePersonaParams(
  persona: NpcPersona,
  base: { callMargin: number; raiseThreshold: number; bluffRate: number },
  memory: AdaptiveAiMemory,
  facingPlayerAggression: boolean,
): { callMargin: number; raiseThreshold: number; bluffRate: number } {
  const adapt = memory.npcs[persona]
  const p = memory.player
  // Confidence ramps smoothly from 0 at 0 hands to 1 around 12 hands.
  const conf = Math.min(1, p.hands / 12)

  let callMargin = base.callMargin + adapt.callMarginShift
  let raiseThreshold = base.raiseThreshold + adapt.raiseShift
  let bluffRate = base.bluffRate + adapt.bluffShift

  if (conf > 0) {
    // Player bluffs often -> Anoko & Bluff catch bluffs looser; tight player -> tighten calls.
    const bluffDelta = (p.bluffRate - 0.2) * conf
    const aggDelta = (p.aggression - 0.35) * conf
    const foldDelta = (p.foldToBet - 0.35) * conf

    if (facingPlayerAggression) {
      if (persona === 'anoko') {
        callMargin -= bluffDelta * 0.22 + Math.max(0, aggDelta) * 0.08
      } else if (persona === 'timid') {
        // Timid respects aggression unless player is caught bluffing very often.
        callMargin += Math.max(0, aggDelta) * 0.06 - Math.max(0, bluffDelta) * 0.1
      } else {
        callMargin -= bluffDelta * 0.16
      }
    }

    // Player folds often to bets -> Anoko & Bluff pressure more with bluffs and value raises.
    if (persona === 'anoko') {
      bluffRate += foldDelta * 0.14
      raiseThreshold -= foldDelta * 0.06
    } else if (persona === 'bluff') {
      bluffRate += foldDelta * 0.18
      raiseThreshold -= foldDelta * 0.05
    } else {
      // Timid gets slightly bolder only if player folds very often.
      bluffRate += Math.max(0, foldDelta) * 0.05
    }
  }

  return {
    callMargin: clamp(callMargin, -0.08, 0.22),
    raiseThreshold: clamp(raiseThreshold, 0.36, 0.84),
    bluffRate: clamp(bluffRate, 0, 0.28),
  }
}

// Bayesian sample weight for an active opponent's hypothetical hand given their public betting aggression.
// aggressionLevel: 0 = passive/ante only, 1 = probe/quarter/min-raise, 2 = half/ddadang/big-bet
export function opponentRangeWeight(
  handStrength01: number,
  aggressionLevel: number,
  isPlayer: boolean,
  memory: AdaptiveAiMemory,
): number {
  const s = clamp(handStrength01, 0, 1)
  if (aggressionLevel <= 0) {
    // Passive opponent: slightly more likely to hold medium/low hands, with small slowplay tail.
    const slowplay = isPlayer ? memory.player.slowplayRate : 0.12
    return s > 0.82 ? 0.65 + slowplay * 1.4 : 1.05 - 0.25 * s
  }
  const bluffFactor = isPlayer ? clamp(memory.player.bluffRate, 0.05, 0.65) : 0.2
  const polarity = aggressionLevel >= 2 ? 2.4 : 1.35
  // Strong hands scale up strongly; bluffFactor preserves a realistic floor for weak hands.
  return bluffFactor + (1 - bluffFactor * 0.6) * Math.pow(0.25 + 0.75 * s, polarity) * 2.1
}

export function describePlayerRead(memory: AdaptiveAiMemory): string {
  const p = memory.player
  if (p.hands < 3) {
    return `관찰 ${p.hands}판 · 성향 파악 중`
  }
  const traits: string[] = []
  if (p.aggression >= 0.48) traits.push('공격적')
  else if (p.aggression <= 0.22) traits.push('신중형')
  else traits.push('균형형')

  if (p.bluffRate >= 0.32) traits.push('블러프 경계')
  else if (p.foldToBet >= 0.48) traits.push('압박 유효')
  else if (p.slowplayRate >= 0.28) traits.push('잠복 주의')
  else if (p.vpip >= 0.72) traits.push('적극 참여')

  return `학습 ${p.hands}판 · ${traits.join(' · ')}`
}
