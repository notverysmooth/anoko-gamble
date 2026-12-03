import { onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'
import { score, type Game } from './blackjackEngine'

export type ScenePose =
  | 'scene_coin_buy'
  | 'scene_bar_exchange'
  | 'scene_gold_bar_drop'
  | 'scene_bond_stamp'
  | 'scene_vault_tier'
  | 'scene_review_calc'

export const SCENE_LINES: Record<ScenePose, string> = {
  scene_coin_buy: '파파! 파야이야!',
  scene_bar_exchange: '파… 파!',
  scene_gold_bar_drop: '파… 파!',
  scene_bond_stamp: '치리치리!',
  scene_vault_tier: '파야… 파야이야!',
  scene_review_calc: '치리… 치리치리.',
}

const seenSceneEvents = new Set<string>()

export function claimSceneEvent(key: string): boolean {
  if (seenSceneEvents.has(key)) return false
  const storageKey = 'woongs-blackjack-scene:' + key
  try {
    if (sessionStorage.getItem(storageKey) === '1') {
      seenSceneEvents.add(key)
      return false
    }
    sessionStorage.setItem(storageKey, '1')
  } catch { /* In-memory tracking suffices when sessionStorage is unavailable. */ }
  seenSceneEvents.add(key)
  return true
}

export function useDealer(game: Ref<Game | undefined>, tableOpen: Ref<boolean>, visible: Ref<boolean>, reduced: Ref<boolean>) {
  const pose = ref('entry_hide_phone')
  const line = ref('파파…')
  const consumed = new Set<string>()
  let timer: number | undefined
  let entering = true

  function change(next: string, message: string) {
    pose.value = next
    line.value = message
  }

  function once(key: string) {
    if (consumed.has(key)) return false
    consumed.add(key)
    const store = 'woongs-blackjack-last-reaction'
    try {
      if (sessionStorage.getItem(store) === key) return false
      sessionStorage.setItem(store, key)
    } catch { /* The in-memory marker is sufficient for this dialog. */ }
    return true
  }

  function resetIdle() {
    clearTimeout(timer)
    if (!tableOpen.value || !visible.value || !game.value) return
    const current = game.value
    const round = current.round
    const serious = current.stats.winStreak >= 3
    if (round?.phase === 'PLAYER_TURN') {
      change(serious ? 'serious_tie' : 'dealer_ready', '파야?')
      timer = window.setTimeout(() => change('thinking_peek', '치리…'), 8000)
      return
    }
    if (round?.phase === 'DEALER_TURN') {
      change('dealer_ready', '파파…')
      return
    }
    if (round?.phase === 'SETTLED') {
      const bj = round.result === 'blackjack'
      const playerBust = score(round.playerCards).total > 21
      const dealerBust = score(round.dealerCards).total > 21
      if (playerBust) change('player_bust', '파파.')
      else if (dealerBust) change('dealer_bust', '치리… 치리!')
      else if (bj) change('player_blackjack', '파야이야!!')
      else if (round.result === 'win') change('player_blackjack', '파야이야!')
      else if (round.result === 'push') change(serious ? 'serious_tie' : 'dealer_ready', '파… 파.')
      else change('dealer_ready', '파파!')

      if (once(round.id + ':settled')) {
        let after: [string, string] | undefined
        if (serious && round.payout - round.totalBet >= 200) after = ['paperwork_dispute', '치리치리!!']
        else if (current.stats.winStreak === 3 && (round.result === 'win' || bj)) after = ['serious_tie', '파야… 파!']
        else if (current.stats.lossStreak === 3 && round.result === 'loss') after = ['thinking_peek', '파… 파파.']
        if (after) {
          const next = after
          timer = window.setTimeout(() => {
            change(...next)
            timer = window.setTimeout(() => idleWait(17_300), 1500)
          }, 1200)
          return
        }
      }
    } else {
      change(serious ? 'serious_tie' : 'dealer_ready', '파파!')
      if (!serious && !reduced.value) {
        timer = window.setTimeout(() => {
          change('legacy_idle', '파파!')
          idleWait(18_200)
        }, 1800)
        return
      }
    }
    idleWait()
  }

  function idleWait(delay = 20_000) {
    timer = window.setTimeout(() => {
      if (reduced.value) { change('legacy_phone', '치리…'); return }
      change('legacy_chair_spin', '치리…')
      timer = window.setTimeout(() => change('legacy_phone', '파파…'), 1040)
    }, delay)
  }

  watch(() => [game.value?.round?.id, game.value?.round?.phase, game.value?.round?.playerCards.length,
    !!game.value, tableOpen.value, visible.value, reduced.value] as const, () => {
    if (entering && tableOpen.value && visible.value && !game.value?.round) return
    entering = false
    resetIdle()
  })

  onMounted(() => {
    if (!visible.value || game.value?.round) { entering = false; resetIdle(); return }
    timer = window.setTimeout(() => {
      entering = false
      resetIdle()
    }, 650)
  })
  onBeforeUnmount(() => clearTimeout(timer))
  return { pose, line, resetIdle }
}

export function useBlackjackSound() {
  let audio: AudioContext | undefined
  function pause() { if (audio?.state === 'running') void audio.suspend().catch(() => {}) }
  function play(effect: 'card' | 'chip' | 'result', volume: number) {
    if (document.hidden || volume === 0 || !window.AudioContext) return
    try {
      const context = audio ??= new AudioContext()
      void context.resume().then(() => {
        if (document.hidden || context.state !== 'running') return
        const oscillator = context.createOscillator()
        const gain = context.createGain()
        const at = context.currentTime
        oscillator.type = 'sine'
        oscillator.frequency.setValueAtTime({ card: 460, chip: 640, result: 520 }[effect], at)
        oscillator.frequency.exponentialRampToValueAtTime(effect === 'result' ? 780 : 280, at + .09)
        gain.gain.setValueAtTime(volume * .09, at)
        gain.gain.exponentialRampToValueAtTime(.001, at + .12)
        oscillator.connect(gain).connect(context.destination)
        oscillator.onended = () => { oscillator.disconnect(); gain.disconnect() }
        oscillator.start(at)
        oscillator.stop(at + .13)
      }).catch(() => {})
    } catch { /* Audio availability never affects a card action. */ }
  }
  onBeforeUnmount(() => { void audio?.close().catch(() => {}); audio = undefined })
  return { play, pause }
}
