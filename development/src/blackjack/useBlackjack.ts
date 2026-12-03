import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { type Game, type Move } from './blackjackEngine'
import { actionId, CHANNEL, commit, DamagedGame, LOCK, openGames, readExisting } from './blackjackStore'
function roundIdForMove(prior: Game, action: Move): string | null {
  switch (action.type) {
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
      return prior.seotda.round?.id ?? null
    case 'DRAW_POKER':
    case 'CLEAR_POKER_ROUND':
      return prior.poker.round?.id ?? null
    case 'HOLDEM_ACTION':
    case 'STEP_HOLDEM_NPC':
    case 'FAST_FORWARD_HOLDEM':
    case 'CLEAR_HOLDEM_ROUND':
      return prior.holdem.round?.id ?? null
    default:
      return prior.round?.id ?? null
  }
}

export function useBlackjack() {
  const game = shallowRef<Game>()
  const busy = ref(false)
  const readOnly = ref(false)
  const hostHidden = ref(document.hidden)
  const error = ref('')
  const notice = ref('')
  const damaged = shallowRef<DamagedGame>()
  let db: IDBDatabase | undefined
  let channel: BroadcastChannel | undefined
  let alive = true
  let release: (() => void) | undefined
  let dealerQueued = false
  let refreshPending = false
  let loadSeq = 0
  const cleanups: (() => void)[] = []

  function closeChannel() { channel?.close(); channel = undefined }

  function fail(reason: unknown) {
    if (!alive) return
    if (reason instanceof Error && reason.message === 'read-only') {
      readOnly.value = true
      return
    }
    if (reason instanceof DamagedGame) {
      damaged.value = reason
      error.value = reason.message
    } else {
      error.value = '저장 공간을 사용할 수 없습니다.'
    }
  }

  function show(state: Game) {
    if (!alive || (game.value && game.value.revision > state.revision)) return
    game.value = state
    scheduleDealer()
  }

  function scheduleDealer() {
    if (dealerQueued || busy.value || !alive || readOnly.value || error.value || hostHidden.value || document.hidden
      || game.value?.round?.phase !== 'DEALER_TURN') return
    dealerQueued = true
    queueMicrotask(() => {
      dealerQueued = false
      if (!hostHidden.value && !document.hidden) void move({ type: 'ADVANCE_DEALER' })
    })
  }

  async function refresh() {
    if (!alive) return
    if (!db) return
    if (busy.value) { refreshPending = true; return }
    try {
      const state = await readExisting(db)
      if (state) show(state)
    } catch (reason) { fail(reason) }
  }

  async function move(action: Move | 'reset') {
    if (busy.value || readOnly.value || !alive) return false
    if (!db) return false
    if (action !== 'reset' && (!game.value || error.value)) return false
    busy.value = true
    notice.value = ''
    try {
      const prior = game.value
      const request = action === 'reset' ? 'reset' : {
        ...action, actionId: actionId(), expectedRevision: prior!.revision, roundId: roundIdForMove(prior!, action),
      }
      const { state, applied } = await commit(db, request)
      if (applied) {
        channel?.postMessage(state.revision)
        if (action === 'reset') {
          error.value = ''
          damaged.value = undefined
          game.value = undefined
        }
      } else if (alive) notice.value = '변경을 적용하지 못했습니다. 현재 상태를 확인해 주세요.'
      show(state)
      return applied
    } catch (reason) {
      fail(reason)
      return false
    } finally {
      busy.value = false
      if (!alive) closeChannel()
      if (refreshPending) { refreshPending = false; void refresh() }
      scheduleDealer()
    }
  }

  async function load(writable: boolean) {
    if (!alive) return
    if (!db) return
    const seq = ++loadSeq
    readOnly.value = !writable
    try {
      const current = writable ? (await commit(db, 'open')).state : await readExisting(db)
      if (!alive || seq !== loadSeq) return
      if (current) show(current)
    } catch (reason) {
      if (seq === loadSeq) fail(reason)
    }
  }

  onMounted(async () => {
    const onVis = () => {
      hostHidden.value = document.hidden
      scheduleDealer()
    }
    document.addEventListener('visibilitychange', onVis)
    cleanups.push(() => document.removeEventListener('visibilitychange', onVis))

    try {
      db = await openGames()
      if (!alive) { db.close(); return }
      if ('BroadcastChannel' in window) {
        channel = new BroadcastChannel(CHANNEL)
        channel.onmessage = () => { void refresh() }
      }
      if (!navigator.locks) { await load(true); return }
      let extra: AbortController | undefined
      await navigator.locks.request(LOCK, { ifAvailable: true }, async lock => {
        if (!alive) return
        if (lock) {
          const held = new Promise<void>(resolve => { release = resolve })
          await load(true)
          await held
          return
        }
        extra = new AbortController()
        release = () => extra?.abort()
        await load(false)
      })
      if (extra && alive) {
        await navigator.locks.request(LOCK, { signal: extra.signal }, async () => {
          if (!alive) return
          const held = new Promise<void>(resolve => { release = resolve })
          await load(true)
          await held
        })
      }
    } catch (reason) { fail(reason) }
  })

  onBeforeUnmount(() => {
    alive = false
    cleanups.forEach(fn => fn())
    release?.()
    db?.close()
    if (!busy.value) closeChannel()
  })
  return { game, busy, readOnly, hostHidden, error, notice, damaged, move }
}
