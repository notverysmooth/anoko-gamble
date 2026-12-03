import { evaluatePokerReview, type PokerReviewResult } from './pokerReview'
import type { PokerCard, PokerPaytableVersion } from './pokerRules'

export type PokerWorkerRequest = {
  type: 'start'
  initialHand: [PokerCard, PokerCard, PokerCard, PokerCard, PokerCard]
  playedMask: number
  bet: number
  paytableVersion: PokerPaytableVersion
}

export type PokerWorkerResponse =
  | { type: 'progress'; done: number; total: number }
  | { type: 'done'; result: PokerReviewResult }

self.onmessage = (event: MessageEvent<PokerWorkerRequest>) => {
  const req = event.data
  if (req?.type !== 'start') return
  const result = evaluatePokerReview(req.initialHand, req.playedMask, req.bet, req.paytableVersion, {
    onProgress: (done, total) => {
      if (done === 1 || done % 4 === 0 || done === total) {
        self.postMessage({ type: 'progress', done, total } satisfies PokerWorkerResponse)
      }
    },
  })
  if (result) {
    self.postMessage({ type: 'done', result } satisfies PokerWorkerResponse)
  }
}
