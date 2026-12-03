export type WealthTier = {
  readonly id: number
  readonly name: string
  readonly minWealth: number
  readonly maxBet: number
}

export const WEALTH_CONFIG = {
  goldCoinPrice: 100,
  coinsPerGoldBar: 10,
  bondPrincipal: 1000,
  bondMaturityRounds: 20,
  bondMaturityInterest: 50,
  refillThreshold: 10,
  refillWallet: 1000,
  tiers: [
    { id: 0, name: '기본 금고', minWealth: 0, maxBet: 2000 },
    { id: 1, name: '은빛 금고', minWealth: 3000, maxBet: 5000 },
    { id: 2, name: '황금 금고', minWealth: 8000, maxBet: 15000 },
    { id: 3, name: '아노코 금고', minWealth: 20000, maxBet: 50000 },
  ] as readonly WealthTier[],
} as const

export const MAX_TIER_BET = WEALTH_CONFIG.tiers[WEALTH_CONFIG.tiers.length - 1]!.maxBet

export type Bond = {
  id: string
  principal: number
  purchasedAtRound: number
  maturityRound: number
  interest: number
}

export type AssetTradeKind =
  | 'BUY_COIN'
  | 'SELL_COIN'
  | 'EXCHANGE_BAR'
  | 'EXCHANGE_COIN'
  | 'BUY_BOND'
  | 'REDEEM_BOND'

export type AssetTrade = {
  id: string
  kind: AssetTradeKind
  at: number
  qty: number
  chipDelta: number
  coinDelta: number
  barDelta: number
  bondId?: string
  early?: boolean
  forfeitedInterest?: number
}

export type VaultEvent = {
  id: string
  tier: number
}

export type WealthState = {
  goldCoins: number
  goldBars: number
  bonds: Bond[]
  seenTiers: number[]
  recentTrades: AssetTrade[]
  lastVaultEvent: VaultEvent | null
}

export function isBondMatured(bond: Bond, settledRounds: number): boolean {
  return settledRounds >= bond.maturityRound
}

export function bondRemainingRounds(bond: Bond, settledRounds: number): number {
  return Math.max(0, bond.maturityRound - settledRounds)
}

export function bondRedemptionValue(bond: Bond, settledRounds: number): number {
  return isBondMatured(bond, settledRounds) ? bond.principal + bond.interest : bond.principal
}

export function coinValuation(goldCoins: number): number {
  return goldCoins * WEALTH_CONFIG.goldCoinPrice
}

export function barValuation(goldBars: number): number {
  return goldBars * WEALTH_CONFIG.coinsPerGoldBar * WEALTH_CONFIG.goldCoinPrice
}

export function bondsValuation(bonds: readonly Bond[], settledRounds: number): number {
  let sum = 0
  for (const bond of bonds) sum += bondRedemptionValue(bond, settledRounds)
  return sum
}

export function assetValuation(wealth: WealthState, settledRounds: number): number {
  return coinValuation(wealth.goldCoins) + barValuation(wealth.goldBars) + bondsValuation(wealth.bonds, settledRounds)
}

export function totalWealth(wallet: number, wealth: WealthState, settledRounds: number): number {
  return wallet + assetValuation(wealth, settledRounds)
}

export function tierForWealth(wealthAmount: number): WealthTier {
  let matched = WEALTH_CONFIG.tiers[0]!
  for (const tier of WEALTH_CONFIG.tiers) {
    if (wealthAmount >= tier.minWealth) matched = tier
  }
  return matched
}

export function nextTierForWealth(wealthAmount: number): { tier: WealthTier; remaining: number } | null {
  for (const tier of WEALTH_CONFIG.tiers) {
    if (wealthAmount < tier.minWealth) {
      return { tier, remaining: tier.minWealth - wealthAmount }
    }
  }
  return null
}

export function maxFirstBet(wallet: number, wealth: WealthState, settledRounds: number, minBet = 10): number {
  const cap = tierForWealth(totalWealth(wallet, wealth, settledRounds)).maxBet
  return Math.floor(Math.min(wallet, cap) / minBet) * minBet
}

export function initialSeenTiers(wealthAmount: number): number[] {
  const current = tierForWealth(wealthAmount).id
  return WEALTH_CONFIG.tiers.filter(t => t.id <= current).map(t => t.id)
}

export function defaultWealth(initialWallet: number = WEALTH_CONFIG.refillWallet): WealthState {
  return {
    goldCoins: 0,
    goldBars: 0,
    bonds: [],
    seenTiers: initialSeenTiers(initialWallet),
    recentTrades: [],
    lastVaultEvent: null,
  }
}

export function hasLiquidAssets(wealth: WealthState): boolean {
  return wealth.goldCoins > 0 || wealth.goldBars > 0 || wealth.bonds.length > 0
}
