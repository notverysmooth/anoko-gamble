import { shallowRef, watch, type Ref } from 'vue'
import type { Round as BlackjackRound } from '../blackjack/blackjackEngine'
import type { HoldemRound } from '../holdem/holdemEngine'
import type { PokerRound } from '../poker/pokerEngine'
import type { SeotdaRound } from '../seotda/seotdaEngine'

export type Mood = 'deal' | 'think' | 'nervous' | 'taunt' | 'raise' | 'call' | 'fold' | 'win' | 'lose' | 'tie'
export type Reaction = { id: number; mood: Mood }
type TableRound = SeotdaRound | HoldemRound
type Seat = 0 | 2 | 3

const mobSeats = [0, 2, 3] as const
const raises = new Set(['PPING', 'QUARTER', 'HALF', 'DDADANG', 'BET_SMALL', 'BET_HALF', 'BET_POT'])
const largeRaises = new Set(['HALF', 'DDADANG', 'BET_HALF', 'BET_POT'])

export function mobSpeech(round: TableRound | null, seatId: 2 | 3): string {
  if (!round) return '…'
  const seat = round.seats[seatId]
  if (seat.folded) return '흑…'
  if (round.settlement) return round.settlement.winners.includes(seatId) ? '하앗!' : '흑흑…'
  if (round.turnSeat === seatId) return seatId === 2 ? '으음…' : '하아?'
  if (seat.lastAction && raises.has(seat.lastAction)) return '하앗!'
  if (seat.lastAction === 'CALL') return '응…'
  return '…'
}

export function useTableReactions(round: Ref<TableRound | null>) {
  const reactions = shallowRef<Partial<Record<Seat, Reaction>>>({})
  let nextId = 0
  watch(round, (current, previous) => {
    const fresh = !current || current.id !== previous?.id
    if (fresh) reactions.value = {}
    if (!current) return
    const nextTurn = current.turnSeat
    const updates: Partial<Record<Seat, Reaction>> = {}
    function signal(seat: Seat, mood: Mood) {
      updates[seat] = { id: ++nextId, mood }
    }
    function signalTurn() {
      if (nextTurn === 2 || nextTurn === 3) {
        signal(nextTurn, 'think')
      }
    }

    if (current.settlement && (fresh || !previous?.settlement)) {
      const winners = current.settlement.winners
      for (const seat of mobSeats) {
        if (winners.includes(seat)) {
          signal(seat, winners.length > 1 ? 'tie' : seat === 3 ? 'taunt' : 'win')
        } else {
          signal(seat, current.seats[seat].folded ? 'fold' : 'lose')
        }
      }
    } else if (fresh) {
      signal(0, 'deal')
      signalTurn()
    } else if (previous && current.log.length === previous.log.length + 1) {
      // The latest public action is also available when the engine has advanced the betting stage.
      if (current.turnSeat !== previous.turnSeat) signalTurn()
      const move = current.log[current.log.length - 1]
      if (move.seat !== 1) {
        if (move.action === 'FOLD') signal(move.seat, 'fold')
        else if (move.action === 'CALL' || move.action === 'CHECK') signal(move.seat, 'call')
        else if (raises.has(move.action)) signal(move.seat, move.seat === 3 ? 'taunt' : 'raise')
      }
      if (move.seat !== 2 && !current.seats[2].folded && largeRaises.has(move.action)) {
        signal(2, 'nervous')
      }
    } else if (previous && current.phase !== previous.phase && !current.settlement) {
      signalTurn()
    }
    if (Object.keys(updates).length) reactions.value = { ...reactions.value, ...updates }
  })
  return reactions
}

export function useSoloReaction(round: Ref<BlackjackRound | PokerRound | null | undefined>) {
  const reaction = shallowRef<Reaction>()
  let nextId = 0
  watch(round, (current, previous) => {
    if (!current) {
      reaction.value = undefined
      return
    }
    // Undefined is the initial, unhydrated blackjack state.
    if (previous === undefined) return
    let mood: Mood | undefined
    if (current.phase === 'SETTLED' && (current.id !== previous?.id || previous.phase !== 'SETTLED')) {
      if ('net' in current) mood = current.net > 0 ? 'win' : current.net < 0 ? 'lose' : 'tie'
      else mood = current.result === 'push' ? 'tie' : current.result === 'loss' ? 'lose' : 'win'
    } else if (current.id !== previous?.id) {
      mood = 'deal'
    } else if ('playerCards' in current && 'playerCards' in previous && current.playerCards.length > previous.playerCards.length) {
      mood = 'think'
    }
    if (mood) reaction.value = { id: ++nextId, mood }
  })
  return reaction
}
