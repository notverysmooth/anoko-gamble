export type CardSuit = '♠' | '♥' | '♣' | '♦'
export type CardRank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K'

const SUIT_SLUG: Record<CardSuit, string> = {
  '♠': 'spades',
  '♥': 'hearts',
  '♣': 'clubs',
  '♦': 'diamonds',
}

export function playingCardUrl(suit: CardSuit, rank: CardRank): string {
  return `./assets/poker/${SUIT_SLUG[suit]}-${rank}.svg`
}
