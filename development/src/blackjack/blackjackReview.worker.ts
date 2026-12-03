import { reviewDecisions, type DecisionSnapshot } from './blackjackReview'

self.addEventListener('message', (event: MessageEvent<DecisionSnapshot[]>) => {
  self.postMessage(reviewDecisions(event.data))
})
