export const catalog = {
  hat_dealer: { name: '딜러 모자', price: 300, slot: 'head' },
  glasses_black: { name: '월루 선글라스', price: 500, slot: 'eyes' },
  mug_gold: { name: '황금 머그', price: 1200, slot: 'desk' },
  back_navy: { name: '기본 카드', price: 0, slot: 'cardBack' },
  back_burgundy: { name: '뿔 장식 카드', price: 400, slot: 'cardBack' },
  back_emerald: { name: '커피 카드', price: 700, slot: 'cardBack' },
  felt_green: { name: '녹색 테이블', price: 0, slot: 'table' },
  felt_wine: { name: '와인 테이블', price: 600, slot: 'table' },
  felt_midnight: { name: '심야 남색 테이블', price: 900, slot: 'table' },
} as const

export type Item = keyof typeof catalog
export type Slot = typeof catalog[Item]['slot']
export type Equipped = Record<Slot, Item | null>
export const defaultEquipment: Equipped = {
  head: null, eyes: null, desk: null, cardBack: 'back_navy', table: 'felt_green',
}
export const items = Object.keys(catalog) as Item[]
export function isItem(id: unknown): id is Item {
  return typeof id === 'string' && Object.hasOwn(catalog, id)
}
