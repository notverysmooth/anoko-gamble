import { defaultAiMemory, validateAiMemory, type AdaptiveAiMemory } from '../ai/adaptiveAi'
import { defaultHoldemSection, type HoldemRound, type HoldemSection } from '../holdem/holdemEngine'
import {
  defaultMobRoster,
  defaultMobWardrobe,
  migrateCutsceneRecord,
  migrateMobRoster,
  migrateMobWardrobe,
  type CutsceneRecord,
  type MobRosterState,
  type MobWardrobeState,
} from '../mob/mobNames'
import { normalizeMobOutfit } from '../mob/mobWardrobe'
import { defaultPokerSection, validHoldMask, type PokerRound, type PokerSection } from '../poker/pokerEngine'
import { isPaytableVersion, POKER_DECK, type PokerCard } from '../poker/pokerRules'
import { defaultSeotdaSection, type SeotdaRound, type SeotdaSeatState, type SeotdaSection } from '../seotda/seotdaEngine'
import { SEOTDA_DECK, SEOTDA_RULES_VERSION, type SeatId, type SeotdaCard } from '../seotda/seotdaRules'
import { catalog, defaultEquipment, isItem, type Slot } from './blackjackCatalog'
import { applyAction, cards, newGame, validBet, validPreferences, type Action, type Card, type Game, type Round } from './blackjackEngine'
import { defaultWealth, MAX_TIER_BET, WEALTH_CONFIG, type AssetTrade, type Bond, type VaultEvent, type WealthState } from './blackjackWealth'

export const DB_NAME = 'anoko-gamble-standalone'
const STORE = 'state'
const KEY = 'blackjack'
export const CHANNEL = 'anoko-gamble-standalone-state'
export const LOCK = 'anoko-gamble-standalone-state-modal'

export class DamagedGame extends Error {
  constructor(readonly raw: unknown) { super('게임 저장 형식을 읽을 수 없습니다.') }
}

const VALID_TRADE_KINDS = new Set(['BUY_COIN', 'SELL_COIN', 'EXCHANGE_BAR', 'EXCHANGE_COIN', 'BUY_BOND', 'REDEEM_BOND'])
const VALID_TIER_IDS = new Set(WEALTH_CONFIG.tiers.map(t => t.id))
const VALID_SEOTDA_PHASES = new Set(['BETTING_1', 'BETTING_2', 'SELECT_PAIR', 'REMATCH_READY', 'SETTLED'])
const VALID_HOLDEM_PHASES = new Set(['PREFLOP', 'FLOP', 'TURN', 'RIVER', 'SETTLED'])

function natural(n: unknown): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= 0
}
function validInt(n: unknown): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n)
}
function validSeatId(n: unknown): n is SeatId {
  return n === 0 || n === 1 || n === 2 || n === 3
}
function validCard(c: Card) {
  const original = c && natural(c.id) && cards[c.id]
  return !!original && c.rank === original.rank && c.suit === original.suit
}
function validHand(hand: Card[]) {
  return Array.isArray(hand) && hand.length >= 2 && hand.length <= 22 && Array.from(hand).every(validCard)
}
function validRound(round: Round) {
  if (!round || typeof round.id !== 'string' || !round.id
    || !validBet(round.initialBet, MAX_TIER_BET, MAX_TIER_BET) || typeof round.doubled !== 'boolean'
    || round.totalBet !== round.initialBet * (round.doubled ? 2 : 1)
    || !validHand(round.playerCards) || !validHand(round.dealerCards)) return false
  const all = [...round.playerCards, ...round.dealerCards]
  if (new Set(all.map(c => c.id)).size !== all.length) return false
  if (round.phase === 'SETTLED') {
    const factors = { loss: 0, push: 1, win: 2, blackjack: 2.5 }
    return round.result !== null && Object.hasOwn(factors, round.result)
      && round.payout === round.totalBet * factors[round.result] && natural(round.settledAt)
  }
  return (round.phase === 'PLAYER_TURN' || round.phase === 'DEALER_TURN')
    && round.dealerCards.length === 2 && round.result === null && round.payout === 0 && round.settledAt === null
}
function validSeotdaCard(c: unknown): c is SeotdaCard {
  if (!c || typeof c !== 'object') return false
  const sc = c as SeotdaCard
  const orig = natural(sc.id) ? SEOTDA_DECK[sc.id] : undefined
  return !!orig && sc.code === orig.code && sc.month === orig.month && sc.kind === orig.kind
}

// Upgrades a v1 (1.3.0) SeotdaRound into v2 (1.4.0) seamlessly if present in existing saves.
function upgradeLegacySeotdaRound(raw: unknown): SeotdaRound | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (r.phase === 'BETTING' || Array.isArray((r.seats as Record<string, unknown>[] | undefined)?.[0]?.hand)) {
    const seatsRaw = r.seats as Array<Record<string, unknown>>
    if (!Array.isArray(seatsRaw) || seatsRaw.length !== 4) return null
    const usedIds = new Set<number>()
    const seats = seatsRaw.map(s => {
      const hand = Array.isArray(s.hand) ? s.hand : []
      for (const c of hand) if (validSeotdaCard(c)) usedIds.add(c.id)
      return {
        id: s.id as SeatId,
        role: s.role as SeotdaSeatState['role'],
        name: String(s.name ?? ''),
        cards: hand as SeotdaCard[],
        selectedPair: null,
        committed: s.committed as number,
        budgetRemaining: s.budgetRemaining as number,
        folded: s.folded as boolean,
        lastAction: (s.lastAction === 'RAISE' ? 'PPING' : s.lastAction) as SeotdaSeatState['lastAction'],
        lastPaid: (s.lastPaid as number) ?? 0,
        aggressionLevel: (s.lastAction === 'RAISE' ? 1 : 0) as 0 | 1 | 2,
      }
    }) as [SeotdaSeatState, SeotdaSeatState, SeotdaSeatState, SeotdaSeatState]
    const remainingDeck = SEOTDA_DECK.filter(c => !usedIds.has(c.id))
    return {
      id: r.id as string,
      rulesVersion: SEOTDA_RULES_VERSION,
      mode: '2card',
      phase: r.phase === 'BETTING' ? 'BETTING_2' : (r.phase as SeotdaRound['phase']),
      ante: r.ante as number,
      maxContribution: r.maxContribution as number,
      leadSeat: r.leadSeat as SeatId,
      turnSeat: r.turnSeat as SeatId | null,
      pendingSeats: (r.pendingSeats as SeatId[]) ?? [],
      currentTarget: r.currentTarget as number,
      lastBetDelta: r.ante as number,
      raiseCount: r.raiseCount as number,
      pot: r.pot as number,
      rematchCount: r.rematchCount as number,
      prngState: r.prngState as number,
      deck: [...SEOTDA_DECK.filter(c => usedIds.has(c.id)), ...remainingDeck],
      deckCursor: usedIds.size,
      seats,
      log: [],
      rematchNotice: (r.rematchNotice as SeotdaRound['rematchNotice']) ?? null,
      settlement: (r.settlement as SeotdaRound['settlement']) ?? null,
    }
  }
  return raw as SeotdaRound
}

function validSeotdaRound(raw: unknown): raw is SeotdaRound {
  if (!raw || typeof raw !== 'object') return false
  const r = raw as SeotdaRound
  if (typeof r.id !== 'string' || !r.id || typeof r.rulesVersion !== 'string'
    || (r.mode !== '2card' && r.mode !== '3card')
    || !VALID_SEOTDA_PHASES.has(r.phase)
    || !natural(r.ante) || r.ante <= 0 || !natural(r.maxContribution) || r.maxContribution < r.ante
    || !validSeatId(r.leadSeat)
    || (r.turnSeat !== null && !validSeatId(r.turnSeat))
    || !Array.isArray(r.pendingSeats) || !r.pendingSeats.every(validSeatId)
    || !natural(r.currentTarget) || !natural(r.lastBetDelta) || !natural(r.raiseCount) || !natural(r.pot)
    || !natural(r.rematchCount) || !natural(r.prngState)
    || !Array.isArray(r.deck) || r.deck.length !== 20 || !r.deck.every(validSeotdaCard)
    || !natural(r.deckCursor) || r.deckCursor > 20
    || !Array.isArray(r.seats) || r.seats.length !== 4
    || !Array.isArray(r.log)) return false
  const usedIds = new Set<number>()
  let committedSum = 0
  for (let i = 0; i < 4; i++) {
    const s = r.seats[i]
    if (!s || s.id !== i || !Array.isArray(s.cards) || s.cards.length < 1 || s.cards.length > 3
      || !s.cards.every(validSeotdaCard)
      || !natural(s.committed) || !natural(s.budgetRemaining) || typeof s.folded !== 'boolean') return false
    if (!s.folded) {
      for (const c of s.cards) {
        if (usedIds.has(c.id)) return false
        usedIds.add(c.id)
      }
    }
    committedSum += s.committed
  }
  return committedSum === r.pot
}

function migrateSeotdaSection(raw: unknown): SeotdaSection | null {
  if (!raw || typeof raw !== 'object') return null
  const s = structuredClone(raw) as SeotdaSection
  if (!validSeatId(s.nextLeadSeat)
    || !s.stats || !(['played', 'wins', 'splits', 'losses', 'folds', 'rematches'] as const).every(k => natural(s.stats[k]))
    || !Array.isArray(s.recentRounds) || s.recentRounds.length > 100) return null
  if (s.round !== null) {
    const upgraded = upgradeLegacySeotdaRound(s.round)
    if (!upgraded || !validSeotdaRound(upgraded)) return null
    s.round = upgraded
  }
  for (const entry of s.recentRounds) {
    if (!entry.mode) entry.mode = '2card'
  }
  return s
}

function validPokerCard(c: unknown): c is PokerCard {
  if (!c || typeof c !== 'object') return false
  const pc = c as PokerCard
  const orig = natural(pc.id) ? POKER_DECK[pc.id] : undefined
  return !!orig && pc.rank === orig.rank && pc.suit === orig.suit
}
function validPokerRound(raw: unknown): raw is PokerRound {
  if (!raw || typeof raw !== 'object') return false
  const r = raw as PokerRound
  if (typeof r.id !== 'string' || !r.id || !isPaytableVersion(r.paytableVersion)
    || (r.phase !== 'HOLD' && r.phase !== 'SETTLED')
    || !natural(r.bet) || r.bet <= 0
    || !Array.isArray(r.initialHand) || r.initialHand.length !== 5 || !r.initialHand.every(validPokerCard)
    || !Array.isArray(r.hand) || r.hand.length !== 5 || !r.hand.every(validPokerCard)
    || !validHoldMask(r.holdMask)
    || !Array.isArray(r.deck) || r.deck.length !== 52 || !r.deck.every(validPokerCard)
    || new Set(r.deck.map(c => c.id)).size !== 52
    || !natural(r.cursor) || r.cursor < 5 || r.cursor > 10
    || !natural(r.multiplier) || !natural(r.payout) || !validInt(r.net)) return false
  return new Set(r.initialHand.map(c => c.id)).size === 5 && new Set(r.hand.map(c => c.id)).size === 5
}
function validPokerSection(raw: unknown): raw is PokerSection {
  if (!raw || typeof raw !== 'object') return false
  const p = raw as PokerSection
  if ((p.round !== null && !validPokerRound(p.round))
    || !p.stats || !(['played', 'wins', 'pushes', 'losses', 'royalFlushes', 'bestPayout'] as const).every(k => natural(p.stats[k]))
    || !Array.isArray(p.recentRounds) || p.recentRounds.length > 100) return false
  return true
}

function validHoldemRound(raw: unknown): raw is HoldemRound {
  if (!raw || typeof raw !== 'object') return false
  const r = raw as HoldemRound
  if (typeof r.id !== 'string' || !r.id || typeof r.rulesVersion !== 'string'
    || !VALID_HOLDEM_PHASES.has(r.phase)
    || !natural(r.bb) || r.bb <= 0 || !natural(r.sb)
    || !natural(r.maxContribution) || r.maxContribution < r.bb
    || !validSeatId(r.dealerSeat) || !validSeatId(r.sbSeat) || !validSeatId(r.bbSeat)
    || (r.turnSeat !== null && !validSeatId(r.turnSeat))
    || !Array.isArray(r.pendingSeats) || !r.pendingSeats.every(validSeatId)
    || !natural(r.streetTarget) || !natural(r.raiseCount) || !natural(r.pot)
    || !natural(r.prngState)
    || !Array.isArray(r.deck) || r.deck.length !== 52 || !r.deck.every(validPokerCard)
    || !natural(r.deckCursor) || r.deckCursor > 52
    || !Array.isArray(r.community) || r.community.length > 5 || !r.community.every(validPokerCard)
    || !Array.isArray(r.seats) || r.seats.length !== 4
    || !Array.isArray(r.log)) return false
  const usedIds = new Set<number>(r.community.map(c => c.id))
  if (usedIds.size !== r.community.length) return false
  let committedSum = 0
  for (let i = 0; i < 4; i++) {
    const s = r.seats[i]
    if (!s || s.id !== i || !Array.isArray(s.hole) || s.hole.length !== 2
      || !validPokerCard(s.hole[0]) || !validPokerCard(s.hole[1])
      || !natural(s.committed) || !natural(s.streetCommitted) || !natural(s.budgetRemaining)
      || typeof s.folded !== 'boolean') return false
    if (usedIds.has(s.hole[0].id) || usedIds.has(s.hole[1].id) || s.hole[0].id === s.hole[1].id) return false
    usedIds.add(s.hole[0].id)
    usedIds.add(s.hole[1].id)
    committedSum += s.committed
  }
  return committedSum === r.pot
}

function validHoldemSection(raw: unknown): raw is HoldemSection {
  if (!raw || typeof raw !== 'object') return false
  const h = raw as HoldemSection
  if (!validSeatId(h.nextDealerSeat)
    || (h.round !== null && !validHoldemRound(h.round))
    || !h.stats || !(['played', 'wins', 'splits', 'losses', 'folds', 'bestPot'] as const).every(k => natural(h.stats[k]))
    || !Array.isArray(h.recentRounds) || h.recentRounds.length > 100) return false
  return true
}

function validBond(bond: unknown): bond is Bond {
  if (!bond || typeof bond !== 'object') return false
  const b = bond as Bond
  return typeof b.id === 'string' && b.id.length > 0
    && natural(b.principal) && b.principal > 0
    && natural(b.purchasedAtRound) && natural(b.maturityRound) && b.maturityRound >= b.purchasedAtRound
    && natural(b.interest)
}
function validTrade(trade: unknown): trade is AssetTrade {
  if (!trade || typeof trade !== 'object') return false
  const t = trade as AssetTrade
  return typeof t.id === 'string' && t.id.length > 0
    && typeof t.kind === 'string' && VALID_TRADE_KINDS.has(t.kind)
    && natural(t.at) && natural(t.qty) && t.qty >= 1
    && validInt(t.chipDelta) && validInt(t.coinDelta) && validInt(t.barDelta)
    && (t.bondId === undefined || (typeof t.bondId === 'string' && t.bondId.length > 0))
    && (t.early === undefined || typeof t.early === 'boolean')
    && (t.forfeitedInterest === undefined || natural(t.forfeitedInterest))
}
function validVaultEvent(event: unknown): event is VaultEvent | null {
  if (event === null || event === undefined) return true
  if (typeof event !== 'object') return false
  const e = event as VaultEvent
  return typeof e.id === 'string' && e.id.length > 0 && natural(e.tier) && VALID_TIER_IDS.has(e.tier)
}
function validWealth(raw: unknown): raw is WealthState {
  if (!raw || typeof raw !== 'object') return false
  const w = raw as WealthState
  if (!natural(w.goldCoins) || !natural(w.goldBars)
    || !Array.isArray(w.bonds) || !w.bonds.every(validBond)
    || new Set(w.bonds.map(b => b.id)).size !== w.bonds.length
    || !Array.isArray(w.seenTiers) || !w.seenTiers.every(t => natural(t) && VALID_TIER_IDS.has(t))
    || !Array.isArray(w.recentTrades) || w.recentTrades.length > 100 || !w.recentTrades.every(validTrade)
    || !validVaultEvent(w.lastVaultEvent)) return false
  return true
}

export function needsMigration(raw: unknown): boolean {
  if (!raw || typeof raw !== 'object') return false
  const g = raw as Partial<Game>
  return g.settledRounds === undefined
    || g.wealth === undefined
    || g.wealth.lastVaultEvent === undefined
    || g.seotda === undefined
    || g.poker === undefined
    || g.holdem === undefined
    || g.aiMemory === undefined
    || g.mobWardrobe === undefined
    || g.mobWardrobe.outfit?.fur === undefined
    || !Array.isArray(g.mobWardrobe.outfit?.scars)
    || g.mobWardrobe.outfit?.face === undefined
    || g.mobRoster === undefined
    || g.mobRoster.timid?.outfit?.fur === undefined
    || !Array.isArray(g.mobRoster.timid?.outfit?.scars)
    || g.mobRoster.bluff?.outfit?.fur === undefined
    || !Array.isArray(g.mobRoster.bluff?.outfit?.scars)
    || g.lastCutscene === undefined
    || (g.lastCutscene !== null && (g.lastCutscene.outfit?.fur === undefined || !Array.isArray(g.lastCutscene.outfit?.scars)))
    || (g.seotda.round !== null && (g.seotda.round as unknown as { mode?: unknown }).mode === undefined)
}

export function migrateGame(raw: unknown): Game {
  const g = raw as Partial<Game>
  if (!g || g.schemaVersion !== 1 || !natural(g.revision) || !natural(g.wallet)
    || !natural(g.refillCount) || !validPreferences(g.preferences)
    || !g.stats || !(['played', 'wins', 'pushes', 'losses', 'blackjacks', 'bestStreak', 'peakWallet',
      'winStreak', 'lossStreak'] as const).every(k => natural(g.stats![k]))
    || g.stats.played !== g.stats.wins + g.stats.pushes + g.stats.losses
    || !Array.isArray(g.owned) || !g.owned.every(isItem)
    || !g.equipped || !(Object.keys(defaultEquipment) as Slot[]).every(slot => {
      const id = g.equipped![slot]
      return id === null ? defaultEquipment[slot] === null
        : isItem(id) && catalog[id].slot === slot && g.owned!.includes(id)
    })
    || !g.shoe || !Array.isArray(g.shoe.cards) || g.shoe.cards.length !== cards.length
    || !Array.from(g.shoe.cards).every(validCard) || new Set(g.shoe.cards.map(c => c.id)).size !== cards.length
    || !natural(g.shoe.cursor) || g.shoe.cursor > cards.length
    || (g.round !== null && !validRound(g.round as Round))
    || !Array.isArray(g.lastActions) || g.lastActions.length > 256
    || !g.lastActions.every(id => typeof id === 'string')
    || !Array.isArray(g.recentRounds) || g.recentRounds.length > 100
    || !g.recentRounds.every(r => validRound(r) && r.phase === 'SETTLED')) throw new DamagedGame(raw)

  const settledRounds = g.settledRounds === undefined ? g.stats.played : g.settledRounds
  if (!natural(settledRounds) || settledRounds < g.stats.played) throw new DamagedGame(raw)

  let wealth: WealthState
  if (g.wealth === undefined) {
    wealth = defaultWealth(g.wallet)
  } else {
    if (!validWealth(g.wealth)) throw new DamagedGame(raw)
    wealth = {
      goldCoins: g.wealth.goldCoins,
      goldBars: g.wealth.goldBars,
      bonds: structuredClone(g.wealth.bonds),
      seenTiers: [...new Set(g.wealth.seenTiers)].sort((a, b) => a - b),
      recentTrades: structuredClone(g.wealth.recentTrades),
      lastVaultEvent: g.wealth.lastVaultEvent ? { ...g.wealth.lastVaultEvent } : null,
    }
  }

  let seotda: SeotdaSection
  if (g.seotda === undefined) {
    seotda = defaultSeotdaSection()
  } else {
    const migrated = migrateSeotdaSection(g.seotda)
    if (!migrated) throw new DamagedGame(raw)
    seotda = migrated
  }

  let poker: PokerSection
  if (g.poker === undefined) {
    poker = defaultPokerSection()
  } else {
    if (!validPokerSection(g.poker)) throw new DamagedGame(raw)
    poker = structuredClone(g.poker)
  }

  let holdem: HoldemSection
  if (g.holdem === undefined) {
    holdem = defaultHoldemSection()
  } else {
    if (!validHoldemSection(g.holdem)) throw new DamagedGame(raw)
    holdem = structuredClone(g.holdem)
  }

  let aiMemory: AdaptiveAiMemory
  if (g.aiMemory === undefined) {
    aiMemory = defaultAiMemory()
  } else {
    const valid = validateAiMemory(g.aiMemory)
    if (!valid) throw new DamagedGame(raw)
    aiMemory = valid
  }

  let mobWardrobe: MobWardrobeState
  if (g.mobWardrobe === undefined) {
    mobWardrobe = defaultMobWardrobe()
  } else {
    const migrated = migrateMobWardrobe(g.mobWardrobe)
    if (!migrated) throw new DamagedGame(raw)
    mobWardrobe = migrated
  }

  let mobRoster: MobRosterState
  if (g.mobRoster === undefined) {
    mobRoster = defaultMobRoster()
  } else {
    const migrated = migrateMobRoster(g.mobRoster)
    if (!migrated) throw new DamagedGame(raw)
    mobRoster = migrated
  }

  let lastCutscene: CutsceneRecord | null
  if (g.lastCutscene === undefined || g.lastCutscene === null) {
    lastCutscene = null
  } else {
    const migrated = migrateCutsceneRecord(g.lastCutscene)
    if (!migrated) throw new DamagedGame(raw)
    lastCutscene = migrated
  }

  // Upgrade any 1.5.0 round outfit snapshots seamlessly.
  const upgradedRound = g.round ? structuredClone(g.round) : null
  if (upgradedRound?.playerOutfit) {
    const norm = normalizeMobOutfit(upgradedRound.playerOutfit)
    if (norm) upgradedRound.playerOutfit = norm
  }
  if (seotda.round?.playerOutfit) {
    const norm = normalizeMobOutfit(seotda.round.playerOutfit)
    if (norm) seotda.round.playerOutfit = norm
  }
  if (seotda.round?.npcSnapshots) {
    for (const k of [2, 3] as const) {
      const norm = normalizeMobOutfit(seotda.round.npcSnapshots[k].outfit)
      if (norm) seotda.round.npcSnapshots[k].outfit = norm
    }
  }
  if (holdem.round?.playerOutfit) {
    const norm = normalizeMobOutfit(holdem.round.playerOutfit)
    if (norm) holdem.round.playerOutfit = norm
  }
  if (holdem.round?.npcSnapshots) {
    for (const k of [2, 3] as const) {
      const norm = normalizeMobOutfit(holdem.round.npcSnapshots[k].outfit)
      if (norm) holdem.round.npcSnapshots[k].outfit = norm
    }
  }
  if (poker.round?.playerOutfit) {
    const norm = normalizeMobOutfit(poker.round.playerOutfit)
    if (norm) poker.round.playerOutfit = norm
  }

  // Enforce single unfinished round invariant across all 4 games.
  const unfinishedCount =
    (g.round && g.round.phase !== 'SETTLED' ? 1 : 0)
    + (seotda.round && seotda.round.phase !== 'SETTLED' ? 1 : 0)
    + (poker.round && poker.round.phase !== 'SETTLED' ? 1 : 0)
    + (holdem.round && holdem.round.phase !== 'SETTLED' ? 1 : 0)
  if (unfinishedCount > 1) throw new DamagedGame(raw)

  return {
    ...(structuredClone(g) as Game),
    round: upgradedRound,
    settledRounds,
    wealth,
    seotda,
    poker,
    holdem,
    aiMemory,
    mobWardrobe,
    mobRoster,
    lastCutscene,
  }
}

export function openGames() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error('열려 있는 다른 창이 게임 저장 공간을 사용 중입니다.'))
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close()
      resolve(request.result)
    }
  })
}

export function readExisting(db: IDBDatabase) {
  return new Promise<Game | undefined>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly')
    const request = tx.objectStore(STORE).get(KEY)
    tx.onabort = () => reject(tx.error)
    tx.oncomplete = () => {
      try { resolve(request.result === undefined ? undefined : migrateGame(request.result)) }
      catch (error) { reject(error) }
    }
  })
}

type Change = Action | 'open' | 'reset'
export function commit(db: IDBDatabase, change: Change) {
  return new Promise<{ state: Game; applied: boolean }>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    const store = tx.objectStore(STORE)
    const request = store.get(KEY)
    let output: { state: Game; applied: boolean }
    let failure: unknown
    tx.oncomplete = () => resolve(output)
    tx.onabort = () => reject(failure ?? tx.error)
    request.onsuccess = () => {
      try {
        const raw = request.result
        let shouldWrite = false
        if (change === 'reset') {
          const state = newGame(natural(raw?.revision) && raw.revision < Number.MAX_SAFE_INTEGER
            ? raw.revision + 1 : 0)
          output = { state, applied: true }
          shouldWrite = true
        } else if (raw === undefined && change === 'open') {
          output = { state: newGame(), applied: true }
          shouldWrite = true
        } else {
          const migrated = needsMigration(raw)
          const current = migrateGame(raw)
          const next = change === 'open' ? null : applyAction(current, change)
          output = { state: next ?? current, applied: next !== null }
          shouldWrite = output.applied || (change === 'open' && migrated)
        }
        if (shouldWrite) store.put(output.state, KEY)
      } catch (error) {
        failure = error
        tx.abort()
      }
    }
  })
}

export function actionId() {
  if (typeof globalThis.crypto?.randomUUID === 'function') return globalThis.crypto.randomUUID()
  const bytes = new Uint8Array(16)
  globalThis.crypto.getRandomValues(bytes)
  bytes[6] = (bytes[6]! & 0x0f) | 0x40
  bytes[8] = (bytes[8]! & 0x3f) | 0x80
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}
