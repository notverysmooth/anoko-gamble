import type { HwatuKind, NpcPersona, SeotdaMonth } from './seotdaRules'

export type MobPose = 'idle' | 'thinking' | 'raise' | 'fold' | 'win'

// Hwatu 20-card image slots (served from WOONGS_WATCHER/web/lounge/assets/seotda/).
export const HWATU_IMAGE_SLOTS: Partial<Record<string, string>> = {
  '1-gwang': './assets/seotda/01_gwang.webp',
  '1-tti': './assets/seotda/01_tti.webp',
  '2-yeol': './assets/seotda/02_yeolkkeut.webp',
  '2-tti': './assets/seotda/02_tti.webp',
  '3-gwang': './assets/seotda/03_gwang.webp',
  '3-tti': './assets/seotda/03_tti.webp',
  '4-yeol': './assets/seotda/04_yeolkkeut.webp',
  '4-tti': './assets/seotda/04_tti.webp',
  '5-yeol': './assets/seotda/05_yeolkkeut.webp',
  '5-tti': './assets/seotda/05_tti.webp',
  '6-yeol': './assets/seotda/06_yeolkkeut.webp',
  '6-tti': './assets/seotda/06_tti.webp',
  '7-yeol': './assets/seotda/07_yeolkkeut.webp',
  '7-tti': './assets/seotda/07_tti.webp',
  '8-gwang': './assets/seotda/08_gwang.webp',
  '8-yeol': './assets/seotda/08_yeolkkeut.webp',
  '9-yeol': './assets/seotda/09_yeolkkeut.webp',
  '9-tti': './assets/seotda/09_tti.webp',
  '10-yeol': './assets/seotda/10_yeolkkeut.webp',
  '10-tti': './assets/seotda/10_tti.webp',
}

export const MOB_IMAGE_SLOTS: Record<Exclude<NpcPersona, 'anoko'>, Partial<Record<MobPose, string>>> = {
  timid: {},
  bluff: {},
}

export const MONTH_META: Record<SeotdaMonth, { flower: string; accent: string; symbol: string }> = {
  1: { flower: '송학', accent: '#c93c38', symbol: '松' },
  2: { flower: '매조', accent: '#d25878', symbol: '梅' },
  3: { flower: '벚꽃', accent: '#e07a9a', symbol: '櫻' },
  4: { flower: '흑싸리', accent: '#5a6b8c', symbol: '藤' },
  5: { flower: '난초', accent: '#4d8a68', symbol: '蘭' },
  6: { flower: '모란', accent: '#c84b6e', symbol: '牡' },
  7: { flower: '홍싸리', accent: '#b84238', symbol: '萩' },
  8: { flower: '공산', accent: '#3d5a73', symbol: '月' },
  9: { flower: '국진', accent: '#c48a28', symbol: '菊' },
  10: { flower: '단풍', accent: '#c44d2a', symbol: '楓' },
}

export const KIND_META: Record<HwatuKind, { badge: string; label: string }> = {
  gwang: { badge: '광', label: '광' },
  yeol: { badge: '열', label: '열끗' },
  tti: { badge: '띠', label: '띠' },
}

export function hwatuImageUrl(code: string | 'back'): string | null {
  return HWATU_IMAGE_SLOTS[code] ?? null
}

export function mobImageUrl(persona: Exclude<NpcPersona, 'anoko'>, pose: MobPose): string | null {
  return MOB_IMAGE_SLOTS[persona][pose] ?? MOB_IMAGE_SLOTS[persona].idle ?? null
}
