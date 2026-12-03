import {
  evaluatePokerIds,
  paytableArray,
  POKER_PAYTABLE_VERSION,
  type PokerCard,
  type PokerPaytableVersion,
} from './pokerRules'

export type PokerMaskResult = {
  mask: number
  heldCount: number
  combos: number
  winCount: number
  totalReturnSum: number
  winRate: number
  evMultiplier: number
  evChips: number
}

export type PokerReviewResult = {
  paytableVersion: PokerPaytableVersion
  bet: number
  playedMask: number
  played: PokerMaskResult
  bestMasks: number[]
  best: PokerMaskResult
  isOptimal: boolean
  evGapChips: number
  totalCombosEvaluated: number
  masks: PokerMaskResult[]
}

export type PokerReviewOptions = {
  onProgress?: (doneMasks: number, totalMasks: number) => void
  shouldCancel?: () => boolean
}

export function evaluatePokerReview(
  initialHand: readonly [PokerCard, PokerCard, PokerCard, PokerCard, PokerCard],
  playedMask: number,
  bet: number,
  paytableVersion: PokerPaytableVersion = POKER_PAYTABLE_VERSION,
  options: PokerReviewOptions = {},
): PokerReviewResult | null {
  const pays = paytableArray(paytableVersion)
  const handIds = [initialHand[0].id, initialHand[1].id, initialHand[2].id, initialHand[3].id, initialHand[4].id]
  const inHand = new Uint8Array(52)
  for (const id of handIds) inHand[id] = 1
  const rem = new Uint8Array(47)
  let rLen = 0
  for (let id = 0; id < 52; id++) {
    if (!inHand[id]) rem[rLen++] = id
  }

  const masks: PokerMaskResult[] = []
  let totalCombosEvaluated = 0

  for (let mask = 0; mask < 32; mask++) {
    if (options.shouldCancel?.()) return null
    const held: number[] = []
    for (let i = 0; i < 5; i++) {
      if ((mask & (1 << i)) !== 0) held.push(handIds[i]!)
    }
    const h = held.length
    let combos = 0
    let winCount = 0
    let totalReturnSum = 0

    if (h === 5) {
      const p = pays[evaluatePokerIds(held[0]!, held[1]!, held[2]!, held[3]!, held[4]!)]!
      combos = 1
      if (p > 0) winCount = 1
      totalReturnSum = p
    } else if (h === 4) {
      const h0 = held[0]!, h1 = held[1]!, h2 = held[2]!, h3 = held[3]!
      for (let i = 0; i < 47; i++) {
        const p = pays[evaluatePokerIds(h0, h1, h2, h3, rem[i]!)]!
        combos++
        if (p > 0) winCount++
        totalReturnSum += p
      }
    } else if (h === 3) {
      const h0 = held[0]!, h1 = held[1]!, h2 = held[2]!
      for (let i = 0; i < 46; i++) {
        const c0 = rem[i]!
        for (let j = i + 1; j < 47; j++) {
          const p = pays[evaluatePokerIds(h0, h1, h2, c0, rem[j]!)]!
          combos++
          if (p > 0) winCount++
          totalReturnSum += p
        }
      }
    } else if (h === 2) {
      const h0 = held[0]!, h1 = held[1]!
      for (let i = 0; i < 45; i++) {
        const c0 = rem[i]!
        for (let j = i + 1; j < 46; j++) {
          const c1 = rem[j]!
          for (let k = j + 1; k < 47; k++) {
            const p = pays[evaluatePokerIds(h0, h1, c0, c1, rem[k]!)]!
            combos++
            if (p > 0) winCount++
            totalReturnSum += p
          }
        }
      }
    } else if (h === 1) {
      const h0 = held[0]!
      for (let i = 0; i < 44; i++) {
        const c0 = rem[i]!
        for (let j = i + 1; j < 45; j++) {
          const c1 = rem[j]!
          for (let k = j + 1; k < 46; k++) {
            const c2 = rem[k]!
            for (let l = k + 1; l < 47; l++) {
              const p = pays[evaluatePokerIds(h0, c0, c1, c2, rem[l]!)]!
              combos++
              if (p > 0) winCount++
              totalReturnSum += p
            }
          }
        }
      }
    } else {
      // h === 0: C(47, 5) = 1,533,939 combinations
      for (let i = 0; i < 43; i++) {
        const c0 = rem[i]!
        for (let j = i + 1; j < 44; j++) {
          const c1 = rem[j]!
          for (let k = j + 1; k < 45; k++) {
            const c2 = rem[k]!
            for (let l = k + 1; l < 46; l++) {
              const c3 = rem[l]!
              for (let m = l + 1; m < 47; m++) {
                const p = pays[evaluatePokerIds(c0, c1, c2, c3, rem[m]!)]!
                combos++
                if (p > 0) winCount++
                totalReturnSum += p
              }
            }
          }
        }
      }
    }

    totalCombosEvaluated += combos
    const evMultiplier = totalReturnSum / combos
    masks.push({
      mask,
      heldCount: h,
      combos,
      winCount,
      totalReturnSum,
      winRate: winCount / combos,
      evMultiplier,
      evChips: evMultiplier * bet,
    })
    options.onProgress?.(mask + 1, 32)
  }

  // Exact rational comparison using BigInt so tied-best masks are mathematically exact.
  let best = masks[0]!
  let bestMasks: number[] = [0]
  for (let i = 1; i < masks.length; i++) {
    const cur = masks[i]!
    const lhs = BigInt(cur.totalReturnSum) * BigInt(best.combos)
    const rhs = BigInt(best.totalReturnSum) * BigInt(cur.combos)
    if (lhs > rhs) {
      best = cur
      bestMasks = [cur.mask]
    } else if (lhs === rhs) {
      bestMasks.push(cur.mask)
    }
  }

  const played = masks[playedMask]!
  const isOptimal = bestMasks.includes(playedMask)
  const evGapChips = isOptimal ? 0 : Math.max(0, best.evChips - played.evChips)

  return {
    paytableVersion,
    bet,
    playedMask,
    played,
    bestMasks,
    best,
    isOptimal,
    evGapChips,
    totalCombosEvaluated,
    masks,
  }
}
