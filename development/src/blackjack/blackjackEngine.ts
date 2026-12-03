import { catalog, defaultEquipment, isItem, type Equipped, type Item } from './blackjackCatalog'
import {
  bondRedemptionValue,
  defaultWealth,
  isBondMatured,
  maxFirstBet,
  tierForWealth,
  totalWealth,
  WEALTH_CONFIG,
  type AssetTrade,
  type WealthState,
} from './blackjackWealth'
import { defaultAiMemory, recordRoundLearning, type AdaptiveAiMemory } from '../ai/adaptiveAi'
import {
  defaultMobRoster,
  defaultMobWardrobe,
  generateNpcMob,
  rollMobName,
  sanitizePlayerMobName,
  type CutsceneRecord,
  type MobRosterState,
  type MobWardrobeState,
} from '../mob/mobNames'
import {
  MOB_SHOP_CATALOG,
  canonicalizeScars,
  isMobItem,
  validMobOutfit,
  type MobItemId,
  type MobOutfit,
  type MobScarKind,
} from '../mob/mobWardrobe'
import { randomSeed } from '../seotda/prng'
import type { SeotdaBetAction } from '../seotda/seotdaAi'
import {
  applySeotdaSeatAction,
  confirmSeotdaRematch,
  defaultSeotdaSection,
  fastForwardSeotda,
  selectSeotdaPair,
  startSeotdaRound,
  stepSeotdaNpc,
  validSeotdaAnte,
  type SeotdaSection,
} from '../seotda/seotdaEngine'
import type { SeotdaMode } from '../seotda/seotdaRules'
import {
  defaultPokerSection,
  drawPokerRound,
  shufflePokerDeck,
  startPokerRound,
  validHoldMask,
  validPokerBet,
  type PokerSection,
} from '../poker/pokerEngine'
import type { PokerCard } from '../poker/pokerRules'
import type { HoldemBetAction } from '../holdem/holdemAi'
import {
  applyHoldemSeatAction,
  defaultHoldemSection,
  fastForwardHoldem,
  startHoldemRound,
  stepHoldemNpc,
  validHoldemBb,
  type HoldemSection,
} from '../holdem/holdemEngine'

export const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'] as const
export const suits = ['♠', '♥', '♣', '♦'] as const
export type Card = { id: number; rank: typeof ranks[number]; suit: typeof suits[number] }
export type PlayerMove = 'HIT' | 'STAND' | 'DOUBLE'
export type PlayerDecision = { action: PlayerMove; canDouble: boolean }
export type Phase = 'PLAYER_TURN' | 'DEALER_TURN' | 'SETTLED'
export type Result = 'loss' | 'push' | 'win' | 'blackjack'
export type GameId = 'blackjack' | 'seotda' | 'poker' | 'holdem'

export type Round = {
  id: string
  phase: Phase
  initialBet: number
  totalBet: number
  playerCards: Card[]
  dealerCards: Card[]
  doubled: boolean
  result: Result | null
  payout: number
  settledAt: number | null
  decisions?: PlayerDecision[]
  playerName?: string
  playerOutfit?: MobOutfit
}
export type Preferences = { sound: boolean; volume: number; reducedMotion: boolean }
export type Game = {
  schemaVersion: 1
  revision: number
  wallet: number
  owned: Item[]
  equipped: Equipped
  preferences: Preferences
  stats: {
    played: number; wins: number; pushes: number; losses: number; blackjacks: number
    bestStreak: number; peakWallet: number; winStreak: number; lossStreak: number
  }
  settledRounds: number
  wealth: WealthState
  shoe: { cards: Card[]; cursor: number }
  round: Round | null
  seotda: SeotdaSection
  poker: PokerSection
  holdem: HoldemSection
  aiMemory: AdaptiveAiMemory
  mobWardrobe: MobWardrobeState
  mobRoster: MobRosterState
  lastCutscene: CutsceneRecord | null
  lastActions: string[]
  recentRounds: Round[]
  refillCount: number
}
export type Move =
  | { type: 'START_ROUND'; bet: number }
  | { type: PlayerMove | 'ADVANCE_DEALER' | 'NEXT_ROUND' | 'REFILL' }
  | { type: 'BUY' | 'EQUIP'; item: Item }
  | { type: 'BUY_MOB_ITEM' | 'EQUIP_MOB_ITEM'; item: MobItemId }
  | { type: 'SET_PLAYER_MOB_NAME'; name: string }
  | { type: 'APPLY_MOB_OUTFIT'; outfit: MobOutfit }
  | { type: 'REROLL_PLAYER_MOB_NAME'; seed?: number }
  | { type: 'BUY_COIN' | 'SELL_COIN' | 'EXCHANGE_BAR' | 'EXCHANGE_COIN'; qty: number }
  | { type: 'BUY_BOND'; qty?: number }
  | { type: 'REDEEM_BOND'; bondId: string }
  | { type: 'START_SEOTDA'; ante: number; mode?: SeotdaMode; seed?: number }
  | { type: 'SEOTDA_ACTION'; action: SeotdaBetAction }
  | { type: 'SELECT_SEOTDA_PAIR'; pair: [number, number] }
  | { type: 'STEP_SEOTDA_NPC'; samples?: number }
  | { type: 'CONFIRM_SEOTDA_REMATCH' }
  | { type: 'FAST_FORWARD_SEOTDA'; samples?: number }
  | { type: 'CLEAR_SEOTDA_ROUND' }
  | { type: 'START_POKER'; bet: number; deck?: PokerCard[] }
  | { type: 'DRAW_POKER'; holdMask: number }
  | { type: 'CLEAR_POKER_ROUND' }
  | { type: 'START_HOLDEM'; bb: number; seed?: number }
  | { type: 'HOLDEM_ACTION'; action: HoldemBetAction }
  | { type: 'STEP_HOLDEM_NPC'; samples?: number }
  | { type: 'FAST_FORWARD_HOLDEM'; samples?: number }
  | { type: 'CLEAR_HOLDEM_ROUND' }
  | { type: 'RESET_AI_MEMORY' }
  | { type: 'PREFERENCES'; preferences: Preferences }
export type Action = Move & { actionId: string; expectedRevision: number; roundId: string | null }
export const MIN_BET = 10
export const MAX_BET = WEALTH_CONFIG.tiers[0]!.maxBet
export const START_WALLET = WEALTH_CONFIG.refillWallet
export const DECK_COUNT = 6
export const cards = Array.from({ length: DECK_COUNT }, (_, deck) =>
  suits.flatMap((suit, s) => ranks.map((rank, r) => ({ id: deck * 52 + s * 13 + r, suit, rank })))).flat()

export function newShoe(random = Math.random) {
  const shuffled = [...cards]
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const current = shuffled[i]!
    shuffled[i] = shuffled[j]!
    shuffled[j] = current
  }
  return shuffled
}

export function newGame(revision = 0): Game {
  return {
    schemaVersion: 1, revision, wallet: START_WALLET,
    owned: ['back_navy', 'felt_green'], equipped: { ...defaultEquipment },
    preferences: { sound: false, volume: 0.35, reducedMotion: false },
    stats: { played: 0, wins: 0, pushes: 0, losses: 0, blackjacks: 0, bestStreak: 0,
      peakWallet: START_WALLET, winStreak: 0, lossStreak: 0 },
    settledRounds: 0,
    wealth: defaultWealth(START_WALLET),
    shoe: { cards: newShoe(), cursor: 0 }, round: null,
    seotda: defaultSeotdaSection(),
    poker: defaultPokerSection(),
    holdem: defaultHoldemSection(),
    aiMemory: defaultAiMemory(),
    mobWardrobe: defaultMobWardrobe(),
    mobRoster: defaultMobRoster(randomSeed()),
    lastCutscene: null,
    lastActions: [], recentRounds: [], refillCount: 0,
  }
}

type RankValue = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10

export function rankValue(rank: Card['rank']): RankValue {
  return (rank === 'A' ? 1 : Number(rank) || 10) as RankValue
}

export function score(hand: Card[]) {
  let total = 0
  let aces = 0
  for (const card of hand) {
    if (card.rank === 'A') aces++
    total += rankValue(card.rank)
  }
  const soft = aces > 0 && total + 10 <= 21
  if (soft) total += 10
  return { total, soft, blackjack: hand.length === 2 && total === 21 }
}

export function resultOf(player: Card[], dealer: Card[]): Result {
  const p = score(player), d = score(dealer)
  if (p.total > 21) return 'loss'
  if (p.blackjack) return d.blackjack ? 'push' : 'blackjack'
  if (d.blackjack) return 'loss'
  if (d.total > 21 || p.total > d.total) return 'win'
  return p.total === d.total ? 'push' : 'loss'
}

export function canDouble(game: Game): boolean {
  const r = game.round
  return !!r && r.phase === 'PLAYER_TURN' && r.playerCards.length === 2 && game.wallet >= r.initialBet
}

export function activeGameOf(game: Game): GameId | null {
  if (game.round && game.round.phase !== 'SETTLED') return 'blackjack'
  if (game.seotda.round && game.seotda.round.phase !== 'SETTLED') return 'seotda'
  if (game.poker.round && game.poker.round.phase !== 'SETTLED') return 'poker'
  if (game.holdem.round && game.holdem.round.phase !== 'SETTLED') return 'holdem'
  return null
}

export function gameTotalWealth(game: Game): number {
  return totalWealth(game.wallet, game.wealth, game.settledRounds)
}

export function gameBetCap(game: Game): number {
  return tierForWealth(gameTotalWealth(game)).maxBet
}

export function gameMaxFirstBet(game: Game): number {
  return maxFirstBet(game.wallet, game.wealth, game.settledRounds, MIN_BET)
}

// Older releases can advance a saved round without recording its decisions.
export function hasCompleteDecisionLog(round: Round): round is Round & { decisions: PlayerDecision[] } {
  const log = round.decisions
  if (!Array.isArray(log) || log.length > round.playerCards.length - 1) return false
  for (const [index, decision] of log.entries()) {
    if (!decision || typeof decision.canDouble !== 'boolean'
      || (index > 0 && decision.canDouble)
      || (decision.action !== 'HIT' && decision.action !== 'STAND' && decision.action !== 'DOUBLE')
      || (decision.action === 'DOUBLE' && !decision.canDouble)
      || (decision.action !== 'HIT' && index !== log.length - 1)) return false
  }
  const last = log.at(-1)?.action
  const cardsUsed = 2 + log.length - (last === 'STAND' ? 1 : 0)
  if (round.playerCards.length !== cardsUsed || round.doubled !== (last === 'DOUBLE')) return false
  if (round.phase === 'PLAYER_TURN') return !last || last === 'HIT'
  return !!last && (last !== 'HIT' || score(round.playerCards).total >= 21)
}

export function canShop(game: Game) {
  return activeGameOf(game) === null
}

export function validBet(bet: number, wallet: number, maxBet = MAX_BET) {
  return Number.isInteger(bet) && bet >= MIN_BET && bet <= maxBet && bet <= wallet && bet % MIN_BET === 0
}

function validQty(qty: unknown): qty is number {
  return typeof qty === 'number' && Number.isSafeInteger(qty) && qty >= 1 && qty <= 1000
}

function draw(game: Game) {
  const card = game.shoe.cards[game.shoe.cursor++]
  if (!card) throw new Error('Card shoe exhausted')
  return card
}

function recordTrade(game: Game, trade: AssetTrade) {
  game.wealth.recentTrades = [...game.wealth.recentTrades.slice(-99), trade]
}

function settle(game: Game, round: Round, now: number) {
  if (round.phase === 'SETTLED') return
  const result = resultOf(round.playerCards, round.dealerCards)
  const payout = round.totalBet * { loss: 0, push: 1, win: 2, blackjack: 2.5 }[result]
  Object.assign(round, { result, payout, phase: 'SETTLED', settledAt: now })
  game.wallet += payout
  // Bond maturity counter only tracks settled Blackjack rounds.
  game.settledRounds++
  const stats = game.stats
  stats.played++
  if (score(round.playerCards).blackjack) stats.blackjacks++
  if (result === 'push') stats.pushes++
  else if (result === 'loss') {
    stats.losses++
    stats.lossStreak++
    stats.winStreak = 0
  } else {
    stats.wins++
    stats.winStreak++
    stats.lossStreak = 0
  }
  stats.bestStreak = Math.max(stats.bestStreak, stats.winStreak)
  game.recentRounds = [...game.recentRounds.slice(-99), round]
  if (result === 'loss' && game.wallet === 0) {
    game.lastCutscene = {
      roundId: round.id,
      gameId: 'blackjack',
      victimKind: 'player',
      victimName: round.playerName ?? game.mobWardrobe.playerName,
      outfit: structuredClone(round.playerOutfit ?? game.mobWardrobe.outfit),
      bannerText: '패배!',
      fastForwarded: false,
    }
  }
}

function finalizeTableCutscene(
  game: Game,
  gameId: 'seotda' | 'holdem',
  round: {
    id: string
    phase: string
    playerName?: string
    playerOutfit?: MobOutfit
    seats: readonly { committed: number }[]
    settlement: { winners: readonly number[]; shares: Record<number, number> } | null
    npcSnapshots?: Record<2 | 3, {
      id: string
      name: string
      outfit: MobOutfit
      chipsBefore: number
      chipsAfter?: number
      busted?: boolean
    }>
  },
  fastForwarded: boolean,
) {
  if (round.phase !== 'SETTLED' || !round.settlement) return
  const snaps = round.npcSnapshots
  const bustedCandidates: { sid: 2 | 3; netLoss: number; name: string; outfit: MobOutfit }[] = []

  if (snaps) {
    for (const [sid, persona] of [[2, 'timid'], [3, 'bluff']] as const) {
      const snap = snaps[sid]
      const seat = round.seats[sid]
      if (!snap || !seat) continue
      const share = round.settlement.shares[sid] ?? 0
      const net = share - seat.committed
      const chipsAfter = Math.max(0, snap.chipsBefore + net)
      const busted = chipsAfter === 0
      snap.chipsAfter = chipsAfter
      snap.busted = busted
      if (busted) {
        bustedCandidates.push({
          sid,
          netLoss: seat.committed - share,
          name: snap.name,
          outfit: snap.outfit,
        })
        const otherPersona = persona === 'timid' ? 'bluff' : 'timid'
        const exclude = [
          game.mobWardrobe.playerName,
          snap.name,
          game.mobRoster[otherPersona].name,
        ]
        game.mobRoster.seq += 1
        const rolled = generateNpcMob(game.mobRoster.seq, persona, game.mobRoster.prngState, exclude)
        game.mobRoster.prngState = rolled.prngState
        game.mobRoster[persona] = rolled.mob
      } else {
        game.mobRoster[persona].chips = chipsAfter
      }
    }
  }

  const playerLost = !round.settlement.winners.includes(0)
  if (playerLost && game.wallet === 0) {
    game.lastCutscene = {
      roundId: round.id,
      gameId,
      victimKind: 'player',
      victimName: round.playerName ?? game.mobWardrobe.playerName,
      outfit: structuredClone(round.playerOutfit ?? game.mobWardrobe.outfit),
      bannerText: '패배!',
      fastForwarded,
    }
    return
  }

  if (bustedCandidates.length > 0) {
    bustedCandidates.sort((a, b) => b.netLoss - a.netLoss)
    const victim = bustedCandidates[0]!
    game.lastCutscene = {
      roundId: round.id,
      gameId,
      victimKind: 'npc',
      victimName: victim.name,
      outfit: structuredClone(victim.outfit),
      bannerText: `${victim.name} 탈락!`,
      fastForwarded,
    }
  }
}

function finishPlayer(game: Game, round: Round, now: number, stand: boolean) {
  const total = score(round.playerCards).total
  if (total > 21) settle(game, round, now)
  else if (stand || total === 21) round.phase = 'DEALER_TURN'
}

export function validPreferences(p: unknown): p is Preferences {
  if (!p || typeof p !== 'object') return false
  const v = p as Preferences
  return typeof v.sound === 'boolean' && typeof v.reducedMotion === 'boolean'
    && Number.isFinite(v.volume) && v.volume >= 0 && v.volume <= 1
}

function expectedRoundIdFor(current: Game, type: Move['type']): string | null {
  switch (type) {
    case 'START_SEOTDA':
    case 'START_POKER':
    case 'START_HOLDEM':
    case 'RESET_AI_MEMORY':
      return null
    case 'SEOTDA_ACTION':
    case 'SELECT_SEOTDA_PAIR':
    case 'STEP_SEOTDA_NPC':
    case 'CONFIRM_SEOTDA_REMATCH':
    case 'FAST_FORWARD_SEOTDA':
    case 'CLEAR_SEOTDA_ROUND':
      return current.seotda.round?.id ?? null
    case 'DRAW_POKER':
    case 'CLEAR_POKER_ROUND':
      return current.poker.round?.id ?? null
    case 'HOLDEM_ACTION':
    case 'STEP_HOLDEM_NPC':
    case 'FAST_FORWARD_HOLDEM':
    case 'CLEAR_HOLDEM_ROUND':
      return current.holdem.round?.id ?? null
    default:
      return current.round?.id ?? null
  }
}

// The caller supplies a committed snapshot. Returning null leaves it unchanged.
export function applyAction(current: Game, action: Action, now = Date.now(), shuffle = newShoe): Game | null {
  if (!action.actionId || action.expectedRevision !== current.revision
    || action.roundId !== expectedRoundIdFor(current, action.type)
    || current.lastActions.includes(action.actionId)) return null
  const game = structuredClone(current)
  const round = game.round
  switch (action.type) {
    case 'START_ROUND': {
      const limit = gameBetCap(game)
      if (activeGameOf(game) !== null || round || !validBet(action.bet, game.wallet, limit)) return null
      if (game.shoe.cards.length - game.shoe.cursor < 80) game.shoe = { cards: shuffle(), cursor: 0 }
      game.wallet -= action.bet
      const [a, b, c, d] = [draw(game), draw(game), draw(game), draw(game)]
      game.round = {
        id: action.actionId, phase: 'PLAYER_TURN', initialBet: action.bet, totalBet: action.bet,
        playerCards: [a, c], dealerCards: [b, d], doubled: false, result: null, payout: 0, settledAt: null, decisions: [],
        playerName: game.mobWardrobe.playerName,
        playerOutfit: structuredClone(game.mobWardrobe.outfit),
      }
      if (score([a, c]).blackjack || score([b, d]).blackjack) settle(game, game.round, now)
      break
    }
    case 'HIT':
    case 'STAND':
    case 'DOUBLE': {
      if (round?.phase !== 'PLAYER_TURN') return null
      const doubleAllowed = canDouble(game)
      if (action.type === 'DOUBLE' && !doubleAllowed) return null
      if (hasCompleteDecisionLog(round)) {
        round.decisions.push({ action: action.type, canDouble: doubleAllowed })
      } else delete round.decisions
      if (action.type === 'DOUBLE') {
        game.wallet -= round.initialBet
        round.totalBet += round.initialBet
        round.doubled = true
      }
      if (action.type !== 'STAND') round.playerCards.push(draw(game))
      finishPlayer(game, round, now, action.type !== 'HIT')
      break
    }
    case 'ADVANCE_DEALER':
      if (round?.phase !== 'DEALER_TURN') return null
      while (score(round.dealerCards).total < 17) round.dealerCards.push(draw(game))
      settle(game, round, now)
      break
    case 'NEXT_ROUND':
      if (round?.phase !== 'SETTLED') return null
      game.round = null
      break
    case 'START_SEOTDA': {
      if (activeGameOf(game) !== null) return null
      if (!validSeotdaAnte(action.ante, game.wallet, gameBetCap(game))) return null
      const mode: SeotdaMode = action.mode === '3card' ? '3card' : '2card'
      const started = startSeotdaRound(action.actionId, action.ante, game.seotda.nextLeadSeat, mode, action.seed)
      started.round.playerName = game.mobWardrobe.playerName
      started.round.playerOutfit = structuredClone(game.mobWardrobe.outfit)
      started.round.npcSnapshots = {
        2: {
          id: game.mobRoster.timid.id,
          name: game.mobRoster.timid.name,
          outfit: structuredClone(game.mobRoster.timid.outfit),
          chipsBefore: game.mobRoster.timid.chips,
        },
        3: {
          id: game.mobRoster.bluff.id,
          name: game.mobRoster.bluff.name,
          outfit: structuredClone(game.mobRoster.bluff.outfit),
          chipsBefore: game.mobRoster.bluff.chips,
        },
      }
      started.round.seats[2].name = game.mobRoster.timid.name
      started.round.seats[3].name = game.mobRoster.bluff.name
      game.wallet += started.walletDelta
      game.seotda.round = started.round
      break
    }
    case 'SEOTDA_ACTION': {
      const wasSettled = game.seotda.round?.phase === 'SETTLED'
      const res = applySeotdaSeatAction(game.seotda, 0, action.action, now)
      if (!res.applied) return null
      game.wallet += res.walletDelta
      if (res.learning) game.aiMemory = recordRoundLearning(game.aiMemory, res.learning)
      if (!wasSettled && game.seotda.round) finalizeTableCutscene(game, 'seotda', game.seotda.round, false)
      break
    }
    case 'SELECT_SEOTDA_PAIR': {
      const wasSettled = game.seotda.round?.phase === 'SETTLED'
      const res = selectSeotdaPair(game.seotda, action.pair, now)
      if (!res.applied) return null
      game.wallet += res.walletDelta
      if (res.learning) game.aiMemory = recordRoundLearning(game.aiMemory, res.learning)
      if (!wasSettled && game.seotda.round) finalizeTableCutscene(game, 'seotda', game.seotda.round, false)
      break
    }
    case 'STEP_SEOTDA_NPC': {
      const wasSettled = game.seotda.round?.phase === 'SETTLED'
      const res = stepSeotdaNpc(game.seotda, now, game.aiMemory, action.samples)
      if (!res.applied) return null
      game.wallet += res.walletDelta
      if (res.learning) game.aiMemory = recordRoundLearning(game.aiMemory, res.learning)
      if (!wasSettled && game.seotda.round) finalizeTableCutscene(game, 'seotda', game.seotda.round, false)
      break
    }
    case 'CONFIRM_SEOTDA_REMATCH': {
      const wasSettled = game.seotda.round?.phase === 'SETTLED'
      const res = confirmSeotdaRematch(game.seotda, now)
      if (!res.applied) return null
      game.wallet += res.walletDelta
      if (res.learning) game.aiMemory = recordRoundLearning(game.aiMemory, res.learning)
      if (!wasSettled && game.seotda.round) finalizeTableCutscene(game, 'seotda', game.seotda.round, false)
      break
    }
    case 'FAST_FORWARD_SEOTDA': {
      const wasSettled = game.seotda.round?.phase === 'SETTLED'
      const res = fastForwardSeotda(game.seotda, now, game.aiMemory, action.samples)
      if (!res.applied) return null
      game.wallet += res.walletDelta
      if (res.learning) game.aiMemory = recordRoundLearning(game.aiMemory, res.learning)
      if (!wasSettled && game.seotda.round) finalizeTableCutscene(game, 'seotda', game.seotda.round, true)
      break
    }
    case 'CLEAR_SEOTDA_ROUND': {
      if (game.seotda.round?.phase !== 'SETTLED') return null
      game.seotda.round = null
      break
    }
    case 'START_POKER': {
      if (activeGameOf(game) !== null) return null
      if (!validPokerBet(action.bet, game.wallet, gameBetCap(game))) return null
      const deckFn = action.deck ? () => [...action.deck!] : shufflePokerDeck
      const started = startPokerRound(action.actionId, action.bet, deckFn)
      started.round.playerName = game.mobWardrobe.playerName
      started.round.playerOutfit = structuredClone(game.mobWardrobe.outfit)
      game.wallet += started.walletDelta
      game.poker.round = started.round
      break
    }
    case 'DRAW_POKER': {
      if (!validHoldMask(action.holdMask)) return null
      const res = drawPokerRound(game.poker, action.holdMask, now)
      if (!res.applied) return null
      game.wallet += res.walletDelta
      const pr = game.poker.round
      if (pr && pr.phase === 'SETTLED' && pr.net < 0 && game.wallet === 0) {
        game.lastCutscene = {
          roundId: pr.id,
          gameId: 'poker',
          victimKind: 'player',
          victimName: pr.playerName ?? game.mobWardrobe.playerName,
          outfit: structuredClone(pr.playerOutfit ?? game.mobWardrobe.outfit),
          bannerText: '패배!',
          fastForwarded: false,
        }
      }
      break
    }
    case 'CLEAR_POKER_ROUND': {
      if (game.poker.round?.phase !== 'SETTLED') return null
      game.poker.round = null
      break
    }
    case 'START_HOLDEM': {
      if (activeGameOf(game) !== null) return null
      if (!validHoldemBb(action.bb, game.wallet, gameBetCap(game))) return null
      const started = startHoldemRound(action.actionId, action.bb, game.holdem.nextDealerSeat, action.seed)
      started.round.playerName = game.mobWardrobe.playerName
      started.round.playerOutfit = structuredClone(game.mobWardrobe.outfit)
      started.round.npcSnapshots = {
        2: {
          id: game.mobRoster.timid.id,
          name: game.mobRoster.timid.name,
          outfit: structuredClone(game.mobRoster.timid.outfit),
          chipsBefore: game.mobRoster.timid.chips,
        },
        3: {
          id: game.mobRoster.bluff.id,
          name: game.mobRoster.bluff.name,
          outfit: structuredClone(game.mobRoster.bluff.outfit),
          chipsBefore: game.mobRoster.bluff.chips,
        },
      }
      started.round.seats[2].name = game.mobRoster.timid.name
      started.round.seats[3].name = game.mobRoster.bluff.name
      game.wallet += started.walletDelta
      game.holdem.round = started.round
      break
    }
    case 'HOLDEM_ACTION': {
      const wasSettled = game.holdem.round?.phase === 'SETTLED'
      const res = applyHoldemSeatAction(game.holdem, 0, action.action, now)
      if (!res.applied) return null
      game.wallet += res.walletDelta
      if (res.learning) game.aiMemory = recordRoundLearning(game.aiMemory, res.learning)
      if (!wasSettled && game.holdem.round) finalizeTableCutscene(game, 'holdem', game.holdem.round, false)
      break
    }
    case 'STEP_HOLDEM_NPC': {
      const wasSettled = game.holdem.round?.phase === 'SETTLED'
      const res = stepHoldemNpc(game.holdem, now, game.aiMemory, action.samples)
      if (!res.applied) return null
      game.wallet += res.walletDelta
      if (res.learning) game.aiMemory = recordRoundLearning(game.aiMemory, res.learning)
      if (!wasSettled && game.holdem.round) finalizeTableCutscene(game, 'holdem', game.holdem.round, false)
      break
    }
    case 'FAST_FORWARD_HOLDEM': {
      const wasSettled = game.holdem.round?.phase === 'SETTLED'
      const res = fastForwardHoldem(game.holdem, now, game.aiMemory, action.samples)
      if (!res.applied) return null
      game.wallet += res.walletDelta
      if (res.learning) game.aiMemory = recordRoundLearning(game.aiMemory, res.learning)
      if (!wasSettled && game.holdem.round) finalizeTableCutscene(game, 'holdem', game.holdem.round, true)
      break
    }
    case 'CLEAR_HOLDEM_ROUND': {
      if (game.holdem.round?.phase !== 'SETTLED') return null
      game.holdem.round = null
      break
    }
    case 'BUY_MOB_ITEM':
    case 'EQUIP_MOB_ITEM': {
      if (!canShop(game) || !isMobItem(action.item)) return null
      const entry = MOB_SHOP_CATALOG[action.item]
      if (action.type === 'BUY_MOB_ITEM') {
        if (game.mobWardrobe.owned.includes(action.item) || game.wallet < entry.price) return null
        game.mobWardrobe.owned.push(action.item)
        game.wallet -= entry.price
      } else {
        if (!game.mobWardrobe.owned.includes(action.item)) return null
        if (entry.slot === 'fur') {
          game.mobWardrobe.outfit.fur = entry.value
        } else if (entry.slot === 'scar') {
          if (entry.value === 'none') {
            game.mobWardrobe.outfit.scars = []
          } else {
            const target = entry.value as MobScarKind
            const cur = new Set<MobScarKind>(game.mobWardrobe.outfit.scars)
            if (cur.has(target)) cur.delete(target)
            else cur.add(target)
            game.mobWardrobe.outfit.scars = canonicalizeScars([...cur])
          }
        } else if (entry.slot === 'garment') {
          game.mobWardrobe.outfit.garment = game.mobWardrobe.outfit.garment === entry.value ? 'none' : entry.value
        } else if (entry.slot === 'mark') {
          game.mobWardrobe.outfit.mark = game.mobWardrobe.outfit.mark === entry.value ? 'plain' : entry.value
        } else if (entry.slot === 'face') {
          game.mobWardrobe.outfit.face = game.mobWardrobe.outfit.face === entry.value ? 'none' : entry.value
        } else if (entry.slot === 'hat') {
          game.mobWardrobe.outfit.hat = game.mobWardrobe.outfit.hat === entry.value ? 'none' : entry.value
        } else if (entry.slot === 'watch') {
          game.mobWardrobe.outfit.watch = game.mobWardrobe.outfit.watch === entry.value ? 'none' : entry.value
        } else {
          game.mobWardrobe.outfit.prop = game.mobWardrobe.outfit.prop === entry.value ? 'none' : entry.value
        }
      }
      break
    }
    case 'SET_PLAYER_MOB_NAME': {
      if (!canShop(game) || typeof action.name !== 'string') return null
      const cleaned = sanitizePlayerMobName(action.name)
      if (!cleaned) return null
      game.mobWardrobe.playerName = cleaned
      break
    }
    case 'APPLY_MOB_OUTFIT': {
      if (!canShop(game) || !validMobOutfit(action.outfit)) return null
      const owned = new Set(game.mobWardrobe.owned)
      const isOwnedOrEmpty = (slot: 'fur' | 'scar' | 'garment' | 'mark' | 'face' | 'hat' | 'watch' | 'prop', value: string): boolean => {
        if (value === 'none' || (slot === 'mark' && value === 'plain') || (slot === 'fur' && value === 'slate')) return true
        for (const id of owned) {
          const entry = MOB_SHOP_CATALOG[id]
          if (entry.slot === slot && entry.value === value) return true
        }
        return false
      }
      const next = action.outfit
      if (
        !isOwnedOrEmpty('fur', next.fur)
        || !next.scars.every(s => isOwnedOrEmpty('scar', s))
        || !isOwnedOrEmpty('garment', next.garment)
        || !isOwnedOrEmpty('mark', next.mark)
        || !isOwnedOrEmpty('face', next.face)
        || !isOwnedOrEmpty('hat', next.hat)
        || !isOwnedOrEmpty('watch', next.watch)
        || !isOwnedOrEmpty('prop', next.prop)
      ) return null
      game.mobWardrobe.outfit = { ...next, scars: canonicalizeScars(next.scars) }
      break
    }
    case 'REROLL_PLAYER_MOB_NAME': {
      if (!canShop(game)) return null
      const prngSeed = action.seed !== undefined
        ? (action.seed >>> 0) || 1
        : randomSeed()
      const rolled = rollMobName(prngSeed, [
        game.mobWardrobe.playerName,
        game.mobRoster.timid.name,
        game.mobRoster.bluff.name,
      ])
      game.mobWardrobe.playerName = rolled.name
      break
    }
    case 'RESET_AI_MEMORY': {
      game.aiMemory = defaultAiMemory()
      break
    }
    case 'REFILL':
      if (!canShop(game) || gameTotalWealth(game) >= WEALTH_CONFIG.refillThreshold) return null
      game.wallet = WEALTH_CONFIG.refillWallet
      game.refillCount++
      break
    case 'BUY':
    case 'EQUIP': {
      if (!canShop(game) || !isItem(action.item)) return null
      const item = catalog[action.item]
      if (action.type === 'BUY') {
        if (game.owned.includes(action.item) || game.wallet < item.price) return null
        game.owned.push(action.item)
        game.wallet -= item.price
      } else {
        if (!game.owned.includes(action.item)) return null
        const equipped = game.equipped[item.slot] === action.item
        if (equipped && (item.slot === 'cardBack' || item.slot === 'table')) return null
        game.equipped[item.slot] = equipped ? null : action.item
      }
      break
    }
    case 'BUY_COIN': {
      if (!canShop(game) || !validQty(action.qty)) return null
      const cost = action.qty * WEALTH_CONFIG.goldCoinPrice
      if (game.wallet < cost) return null
      game.wallet -= cost
      game.wealth.goldCoins += action.qty
      recordTrade(game, {
        id: action.actionId, kind: 'BUY_COIN', at: now, qty: action.qty,
        chipDelta: -cost, coinDelta: action.qty, barDelta: 0,
      })
      break
    }
    case 'SELL_COIN': {
      if (!canShop(game) || !validQty(action.qty)) return null
      if (game.wealth.goldCoins < action.qty) return null
      const proceeds = action.qty * WEALTH_CONFIG.goldCoinPrice
      game.wealth.goldCoins -= action.qty
      game.wallet += proceeds
      recordTrade(game, {
        id: action.actionId, kind: 'SELL_COIN', at: now, qty: action.qty,
        chipDelta: proceeds, coinDelta: -action.qty, barDelta: 0,
      })
      break
    }
    case 'EXCHANGE_BAR': {
      if (!canShop(game) || !validQty(action.qty)) return null
      const neededCoins = action.qty * WEALTH_CONFIG.coinsPerGoldBar
      if (game.wealth.goldCoins < neededCoins) return null
      game.wealth.goldCoins -= neededCoins
      game.wealth.goldBars += action.qty
      recordTrade(game, {
        id: action.actionId, kind: 'EXCHANGE_BAR', at: now, qty: action.qty,
        chipDelta: 0, coinDelta: -neededCoins, barDelta: action.qty,
      })
      break
    }
    case 'EXCHANGE_COIN': {
      if (!canShop(game) || !validQty(action.qty)) return null
      if (game.wealth.goldBars < action.qty) return null
      const receivedCoins = action.qty * WEALTH_CONFIG.coinsPerGoldBar
      game.wealth.goldBars -= action.qty
      game.wealth.goldCoins += receivedCoins
      recordTrade(game, {
        id: action.actionId, kind: 'EXCHANGE_COIN', at: now, qty: action.qty,
        chipDelta: 0, coinDelta: receivedCoins, barDelta: -action.qty,
      })
      break
    }
    case 'BUY_BOND': {
      const qty = action.qty ?? 1
      if (!canShop(game) || !validQty(qty)) return null
      const cost = qty * WEALTH_CONFIG.bondPrincipal
      if (game.wallet < cost) return null
      game.wallet -= cost
      for (let i = 0; i < qty; i++) {
        const bondId = qty === 1 ? action.actionId : `${action.actionId}-${i + 1}`
        game.wealth.bonds.push({
          id: bondId,
          principal: WEALTH_CONFIG.bondPrincipal,
          purchasedAtRound: game.settledRounds,
          maturityRound: game.settledRounds + WEALTH_CONFIG.bondMaturityRounds,
          interest: WEALTH_CONFIG.bondMaturityInterest,
        })
      }
      recordTrade(game, {
        id: action.actionId, kind: 'BUY_BOND', at: now, qty,
        chipDelta: -cost, coinDelta: 0, barDelta: 0,
        bondId: qty === 1 ? action.actionId : undefined,
      })
      break
    }
    case 'REDEEM_BOND': {
      if (!canShop(game) || typeof action.bondId !== 'string' || !action.bondId) return null
      const index = game.wealth.bonds.findIndex(b => b.id === action.bondId)
      if (index === -1) return null
      const bond = game.wealth.bonds[index]!
      const matured = isBondMatured(bond, game.settledRounds)
      const payout = bondRedemptionValue(bond, game.settledRounds)
      game.wealth.bonds.splice(index, 1)
      game.wallet += payout
      recordTrade(game, {
        id: action.actionId, kind: 'REDEEM_BOND', at: now, qty: 1,
        chipDelta: payout, coinDelta: 0, barDelta: 0,
        bondId: bond.id,
        early: !matured,
        forfeitedInterest: matured ? 0 : bond.interest,
      })
      break
    }
    case 'PREFERENCES':
      if (!validPreferences(action.preferences)) return null
      game.preferences = action.preferences
      break
    default:
      return null
  }
  const tier = tierForWealth(gameTotalWealth(game))
  if (tier.id > 0 && !game.wealth.seenTiers.includes(tier.id)) {
    const seen = new Set(game.wealth.seenTiers)
    for (let id = 0; id <= tier.id; id++) seen.add(id)
    game.wealth.seenTiers = [...seen].sort((a, b) => a - b)
    game.wealth.lastVaultEvent = { id: action.actionId, tier: tier.id }
  }
  game.stats.peakWallet = Math.max(game.wallet, game.stats.peakWallet)
  game.revision++
  game.lastActions = [...game.lastActions.slice(-255), action.actionId]
  return game
}
