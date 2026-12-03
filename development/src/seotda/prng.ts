// Deterministic, JSON-serializable PRNG (Mulberry32) so spectate, reload, and fast-forward match identically.
export type PrngState = number

export function seedPrng(seed: number): PrngState {
  const s = (seed >>> 0) || 0x9e3779b9
  return s >>> 0
}

export function randomSeed(): PrngState {
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    const buf = new Uint32Array(1)
    globalThis.crypto.getRandomValues(buf)
    return seedPrng(buf[0]!)
  }
  return seedPrng(Math.floor(Math.random() * 0xffffffff))
}

export function nextUint32(state: PrngState): { value: number; next: PrngState } {
  const next = (state + 0x6d2b79f5) >>> 0
  let t = Math.imul(next ^ (next >>> 15), 1 | next)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  const value = (t ^ (t >>> 14)) >>> 0
  return { value, next }
}

export function nextFloat(state: PrngState): { value: number; next: PrngState } {
  const { value, next } = nextUint32(state)
  return { value: value / 0x100000000, next }
}

export function shuffleWithPrng<T>(items: readonly T[], state: PrngState): { items: T[]; next: PrngState } {
  const out = [...items]
  let cur = state
  for (let i = out.length - 1; i > 0; i--) {
    const step = nextUint32(cur)
    cur = step.next
    const j = step.value % (i + 1)
    const tmp = out[i]!
    out[i] = out[j]!
    out[j] = tmp
  }
  return { items: out, next: cur }
}
