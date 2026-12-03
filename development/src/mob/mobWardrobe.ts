export type MobFurId = 'slate' | 'cream' | 'ash' | 'peach' | 'mint' | 'shadow' | 'albino'
export type MobScarId =
  | 'none'
  | 'ear_notch'
  | 'ear_missing'
  | 'arm_sling'
  | 'arm_hook'
  | 'bandage_head'
  | 'stitch_body'
  | 'hollow_crack'
export type MobScarKind = Exclude<MobScarId, 'none'>

export type MobGarmentId =
  | 'none'
  | 'lavender'
  | 'pistachio'
  | 'rose'
  | 'cream'
  | 'sky'
  | 'apricot'
  | 'tattered'
  | 'hospital'
  | 'patched_coat'
  | 'parallel_cloak'
  | 'tuxedo'
  | 'anoko_apron'
  | 'royal_cape'
export type MobMarkId = 'plain' | 'moon' | 'star' | 'patch_x' | 'claw_mark' | 'gold_emblem'
export type MobFaceId =
  | 'none'
  | 'blush'
  | 'bandaid'
  | 'dark_circles'
  | 'glasses_round'
  | 'eyepatch'
  | 'sunglasses'
  | 'monocle'
  | 'parallel_eyes'
export type MobHatId =
  | 'none'
  | 'beanie'
  | 'cap'
  | 'beret'
  | 'bucket'
  | 'tattered_hood'
  | 'paper_bag'
  | 'top_hat'
  | 'anoko_band'
  | 'crown'
export type MobWatchId = 'none' | 'gold-watch' | 'wrist_bandage' | 'chain_shackle'
export type MobPropId =
  | 'none'
  | 'sasumata'
  | 'nunchaku'
  | 'microphone'
  | 'broken_sasumata'
  | 'coffee_mug'
  | 'lantern'
  | 'chip_tower'
  | 'gold_cane'

export type MobPose = 'idle' | 'thinking' | 'raise' | 'fold' | 'bust' | 'win'

export type MobOutfit = {
  fur: MobFurId
  scars: MobScarKind[]
  garment: MobGarmentId
  mark: MobMarkId
  face: MobFaceId
  hat: MobHatId
  watch: MobWatchId
  prop: MobPropId
}

export type MobSlot = 'fur' | 'scar' | 'garment' | 'mark' | 'face' | 'hat' | 'watch' | 'prop'
export type MobItemTag = 'parallel' | 'rare' | undefined

type MobCatalogEntry = {
  readonly name: string
  readonly price: number
  readonly slot: MobSlot
  readonly value: string
  readonly tag?: 'parallel' | 'rare'
  readonly desc?: string
}

export const MOB_SHOP_CATALOG = {
  // 털색 (fur)
  fur_slate: { name: '회청 모브 (기본)', price: 0, slot: 'fur', value: 'slate' },
  fur_cream: { name: '우유빛 털', price: 200, slot: 'fur', value: 'cream' },
  fur_ash: { name: '잿빛 생존자', price: 300, slot: 'fur', value: 'ash', tag: 'parallel' },
  fur_peach: { name: '복숭아 털', price: 350, slot: 'fur', value: 'peach' },
  fur_mint: { name: '박하 털', price: 350, slot: 'fur', value: 'mint' },
  fur_shadow: { name: '평행세계 그림자', price: 1200, slot: 'fur', value: 'shadow', tag: 'parallel' },
  fur_albino: { name: '하얀 변이체', price: 2500, slot: 'fur', value: 'albino', tag: 'rare' },

  // 평행세계 흔적 · 신체 결손/붕대 (scar — 중복 착용 가능!)
  scar_none: { name: '멀쩡한 일상 (전체 해제)', price: 0, slot: 'scar', value: 'none' },
  scar_ear_notch: { name: '오른쪽 귀 베임', price: 350, slot: 'scar', value: 'ear_notch', tag: 'parallel', desc: '중복 가능 · 파자마 귀 홀쭉' },
  scar_bandage_head: { name: '머리 붕대·볼 반창고', price: 500, slot: 'scar', value: 'bandage_head', tag: 'parallel', desc: '중복 가능 · 구호소 붕대' },
  scar_ear_missing: { name: '왼쪽 귀 결손 (붕대)', price: 600, slot: 'scar', value: 'ear_missing', tag: 'parallel', desc: '중복 가능 · 파자마 빈 귀' },
  scar_arm_sling: { name: '왼팔 결손 (압박 붕대)', price: 800, slot: 'scar', value: 'arm_sling', tag: 'parallel', desc: '중복 가능 · 파자마 빈 소매' },
  scar_stitch_body: { name: '평행세계 꿰맨 자국', price: 1200, slot: 'scar', value: 'stitch_body', tag: 'parallel', desc: '중복 가능 · X자 실밥 자국' },
  scar_arm_hook: { name: '평행세계 갈고리 의수', price: 1500, slot: 'scar', value: 'arm_hook', tag: 'parallel', desc: '중복 가능 · 오른손 의수' },
  scar_hollow_crack: { name: '평행세계 균열', price: 4500, slot: 'scar', value: 'hollow_crack', tag: 'parallel', desc: '중복 가능 · 도자기 공허 틈' },

  // 의상 (garment)
  garment_lavender: { name: '라벤더 파자마', price: 0, slot: 'garment', value: 'lavender' },
  garment_cream: { name: '바닐라 파자마', price: 150, slot: 'garment', value: 'cream' },
  garment_sky: { name: '소다 파자마', price: 180, slot: 'garment', value: 'sky' },
  garment_apricot: { name: '살구 파자마', price: 180, slot: 'garment', value: 'apricot' },
  garment_pistachio: { name: '피스타치오 파자마', price: 220, slot: 'garment', value: 'pistachio' },
  garment_rose: { name: '딸기우유 파자마', price: 250, slot: 'garment', value: 'rose' },
  garment_tattered: { name: '헤진 낡은 파자마', price: 300, slot: 'garment', value: 'tattered', tag: 'parallel', desc: '찢긴 밑단·기운 천·떨어진 단추' },
  garment_hospital: { name: '구호소 환자복', price: 700, slot: 'garment', value: 'hospital', tag: 'parallel', desc: '토벌 뒤 지급된 줄무늬 환자복' },
  garment_patched_coat: { name: '누더기 토벌 망토', price: 900, slot: 'garment', value: 'patched_coat', tag: 'parallel', desc: '덧대고 기운 낡은 망토' },
  garment_tuxedo: { name: '하이롤러 턱시도', price: 2500, slot: 'garment', value: 'tuxedo', tag: 'rare', desc: '검정 정장과 루비 나비넥타이' },
  garment_parallel_cloak: { name: '평행세계 헤진 외투', price: 3500, slot: 'garment', value: 'parallel_cloak', tag: 'parallel', desc: '검붉은 안감의 너덜한 롱코트' },
  garment_anoko_apron: { name: '아노코 딜러 조끼', price: 5000, slot: 'garment', value: 'anoko_apron', tag: 'rare', desc: '휴게실 딜러 전용 녹색 조끼' },
  garment_royal_cape: { name: '황금 군주 망토', price: 8000, slot: 'garment', value: 'royal_cape', tag: 'rare', desc: '자주 벨벳과 흰 털 카라 망토' },

  // 가슴 자수/패치 (mark)
  mark_plain: { name: '민무늬 (기본)', price: 0, slot: 'mark', value: 'plain' },
  mark_moon: { name: '초승달 자수', price: 120, slot: 'mark', value: 'moon' },
  mark_star: { name: '별 자수', price: 120, slot: 'mark', value: 'star' },
  mark_patch_x: { name: '기운 천 패치', price: 180, slot: 'mark', value: 'patch_x', tag: 'parallel' },
  mark_claw_mark: { name: '괴물 발톱 자국', price: 450, slot: 'mark', value: 'claw_mark', tag: 'parallel' },
  mark_gold_emblem: { name: '황금 클로버 문장', price: 1500, slot: 'mark', value: 'gold_emblem', tag: 'rare' },

  // 눈·안경·얼굴 장식 (face)
  face_none: { name: '기본 표정', price: 0, slot: 'face', value: 'none' },
  face_blush: { name: '발그레 홍조', price: 150, slot: 'face', value: 'blush' },
  face_bandaid: { name: '콧등 반창고', price: 200, slot: 'face', value: 'bandaid', tag: 'parallel' },
  face_dark_circles: { name: '야근 다크서클', price: 300, slot: 'face', value: 'dark_circles', tag: 'parallel' },
  face_glasses_round: { name: '둥근 안경', price: 400, slot: 'face', value: 'glasses_round' },
  face_eyepatch: { name: '한쪽 눈 안대', price: 550, slot: 'face', value: 'eyepatch', tag: 'parallel', desc: '평행세계 가죽 안대' },
  face_sunglasses: { name: '월루 선글라스', price: 650, slot: 'face', value: 'sunglasses' },
  face_monocle: { name: '황금 모노클', price: 1800, slot: 'face', value: 'monocle', tag: 'rare' },
  face_parallel_eyes: { name: '평행세계 동공', price: 3000, slot: 'face', value: 'parallel_eyes', tag: 'parallel', desc: '서늘하게 잠식된 소용돌이 눈' },

  // 모자 (hat — #hat 레이어 분리, 패배 시 툭 낙하!)
  hat_cap: { name: '캡모자', price: 200, slot: 'hat', value: 'cap' },
  hat_beanie: { name: '방울 털모자', price: 240, slot: 'hat', value: 'beanie' },
  hat_bucket: { name: '버킷햇', price: 260, slot: 'hat', value: 'bucket' },
  hat_beret: { name: '베레모', price: 280, slot: 'hat', value: 'beret' },
  hat_tattered_hood: { name: '헤진 두건', price: 350, slot: 'hat', value: 'tattered_hood', tag: 'parallel' },
  hat_paper_bag: { name: '구멍 뚫린 종이봉투', price: 500, slot: 'hat', value: 'paper_bag', tag: 'parallel' },
  hat_top_hat: { name: '하이롤러 실크햇', price: 2200, slot: 'hat', value: 'top_hat', tag: 'rare' },
  hat_anoko_band: { name: '아노코 뿔 머리띠', price: 4000, slot: 'hat', value: 'anoko_band', tag: 'rare' },
  hat_crown: { name: '황금 왕관', price: 12000, slot: 'hat', value: 'crown', tag: 'rare' },

  // 손목 장식 (watch)
  watch_bandage: { name: '손목 압박 붕대', price: 220, slot: 'watch', value: 'wrist_bandage', tag: 'parallel' },
  watch_gold: { name: '금시계', price: 650, slot: 'watch', value: 'gold-watch' },
  watch_shackle: { name: '끊어진 쇠사슬 족쇄', price: 1400, slot: 'watch', value: 'chain_shackle', tag: 'parallel' },

  // 오른손 소품 (prop)
  prop_microphone: { name: '마이크', price: 320, slot: 'prop', value: 'microphone' },
  prop_coffee_mug: { name: '야근 커피머그', price: 360, slot: 'prop', value: 'coffee_mug' },
  prop_nunchaku: { name: '쌍절곤', price: 380, slot: 'prop', value: 'nunchaku' },
  prop_broken_sasumata: { name: '부러진 사스마타', price: 420, slot: 'prop', value: 'broken_sasumata', tag: 'parallel' },
  prop_sasumata: { name: '사스마타', price: 450, slot: 'prop', value: 'sasumata' },
  prop_lantern: { name: '평행세계 낡은 랜턴', price: 1100, slot: 'prop', value: 'lantern', tag: 'parallel' },
  prop_chip_tower: { name: '황금 칩 더미', price: 3200, slot: 'prop', value: 'chip_tower', tag: 'rare' },
  prop_gold_cane: { name: '황금 지팡이', price: 7500, slot: 'prop', value: 'gold_cane', tag: 'rare' },
} as const satisfies Record<string, MobCatalogEntry>

export type MobItemId = keyof typeof MOB_SHOP_CATALOG
export const mobItemIds = Object.keys(MOB_SHOP_CATALOG) as MobItemId[]

export function isMobItem(id: unknown): id is MobItemId {
  return typeof id === 'string' && Object.hasOwn(MOB_SHOP_CATALOG, id)
}

export const defaultMobOutfit: MobOutfit = {
  fur: 'slate',
  scars: [],
  garment: 'lavender',
  mark: 'plain',
  face: 'none',
  hat: 'none',
  watch: 'none',
  prop: 'none',
}

export const DEFAULT_MOB_OWNED: MobItemId[] = [
  'fur_slate',
  'scar_none',
  'garment_lavender',
  'mark_plain',
  'face_none',
]

const FUR_VALUES = new Set<MobFurId>(['slate', 'cream', 'ash', 'peach', 'mint', 'shadow', 'albino'])
export const SCAR_KIND_ORDER: readonly MobScarKind[] = [
  'ear_notch',
  'ear_missing',
  'arm_sling',
  'arm_hook',
  'bandage_head',
  'stitch_body',
  'hollow_crack',
]
const SCAR_KIND_VALUES = new Set<MobScarKind>(SCAR_KIND_ORDER)
const GARMENT_VALUES = new Set<MobGarmentId>([
  'none', 'lavender', 'pistachio', 'rose', 'cream', 'sky', 'apricot',
  'tattered', 'hospital', 'patched_coat', 'parallel_cloak', 'tuxedo', 'anoko_apron', 'royal_cape',
])
const HOODED_PAJAMA_COLORS: Partial<Record<MobGarmentId, { fill: string; seam: string }>> = {
  lavender: { fill: '#cfbeea', seam: '#a78abd' },
  pistachio: { fill: '#cfdfa5', seam: '#96ac73' },
  rose: { fill: '#f3adba', seam: '#ce8293' },
  cream: { fill: '#f5ead3', seam: '#c5ac85' },
  sky: { fill: '#afdae7', seam: '#7daebb' },
  apricot: { fill: '#f7c39f', seam: '#ce9077' },
}
const MARK_VALUES = new Set<MobMarkId>(['plain', 'moon', 'star', 'patch_x', 'claw_mark', 'gold_emblem'])
const FACE_VALUES = new Set<MobFaceId>([
  'none', 'blush', 'bandaid', 'dark_circles', 'glasses_round', 'eyepatch', 'sunglasses', 'monocle', 'parallel_eyes',
])
const HAT_VALUES = new Set<MobHatId>([
  'none', 'beanie', 'cap', 'beret', 'bucket', 'tattered_hood', 'paper_bag', 'top_hat', 'anoko_band', 'crown',
])
const WATCH_VALUES = new Set<MobWatchId>(['none', 'gold-watch', 'wrist_bandage', 'chain_shackle'])
const PROP_VALUES = new Set<MobPropId>([
  'none', 'sasumata', 'nunchaku', 'microphone', 'broken_sasumata', 'coffee_mug', 'lantern', 'chip_tower', 'gold_cane',
])

export function canonicalizeScars(raw: readonly MobScarKind[]): MobScarKind[] {
  const set = new Set<MobScarKind>()
  for (const s of raw) {
    if (SCAR_KIND_VALUES.has(s)) set.add(s)
  }
  return SCAR_KIND_ORDER.filter(s => set.has(s))
}

export function outfitScarsOf(outfit: { scars?: readonly MobScarKind[]; scar?: MobScarId }): MobScarKind[] {
  if (Array.isArray(outfit.scars)) return canonicalizeScars(outfit.scars)
  if (outfit.scar && outfit.scar !== 'none' && SCAR_KIND_VALUES.has(outfit.scar)) return [outfit.scar]
  return []
}

export function normalizeMobOutfit(raw: unknown): MobOutfit | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Partial<MobOutfit> & { scar?: MobScarId }
  const fur: MobFurId = o.fur === undefined ? 'slate' : o.fur
  const face: MobFaceId = o.face === undefined ? 'none' : o.face

  let scars: MobScarKind[]
  if (o.scars !== undefined) {
    if (!Array.isArray(o.scars) || !o.scars.every(s => typeof s === 'string' && SCAR_KIND_VALUES.has(s as MobScarKind))) {
      return null
    }
    scars = canonicalizeScars(o.scars as MobScarKind[])
  } else if (o.scar !== undefined) {
    if (o.scar === 'none') {
      scars = []
    } else if (SCAR_KIND_VALUES.has(o.scar)) {
      scars = [o.scar]
    } else {
      return null
    }
  } else {
    scars = []
  }

  if (
    !FUR_VALUES.has(fur)
    || !o.garment || !GARMENT_VALUES.has(o.garment)
    || !o.mark || !MARK_VALUES.has(o.mark)
    || !FACE_VALUES.has(face)
    || !o.hat || !HAT_VALUES.has(o.hat)
    || !o.watch || !WATCH_VALUES.has(o.watch)
    || !o.prop || !PROP_VALUES.has(o.prop)
  ) {
    return null
  }
  return {
    fur,
    scars,
    garment: o.garment,
    mark: o.mark,
    face,
    hat: o.hat,
    watch: o.watch,
    prop: o.prop,
  }
}

export function validMobOutfit(raw: unknown): raw is MobOutfit {
  if (!raw || typeof raw !== 'object') return false
  const o = raw as MobOutfit
  return FUR_VALUES.has(o.fur)
    && Array.isArray(o.scars)
    && o.scars.every(s => SCAR_KIND_VALUES.has(s))
    && GARMENT_VALUES.has(o.garment)
    && MARK_VALUES.has(o.mark)
    && FACE_VALUES.has(o.face)
    && HAT_VALUES.has(o.hat)
    && WATCH_VALUES.has(o.watch)
    && PROP_VALUES.has(o.prop)
}

const FUR_COLORS: Record<MobFurId, { fill: string; cheek: string }> = {
  slate: { fill: '#899fa5', cheek: '#27252b' },
  cream: { fill: '#ece5d4', cheek: '#3c3438' },
  ash: { fill: '#6e777d', cheek: '#1f1d22' },
  peach: { fill: '#e7c0b8', cheek: '#462c30' },
  mint: { fill: '#a3c4ba', cheek: '#27302e' },
  shadow: { fill: '#4b505c', cheek: '#15161c' },
  albino: { fill: '#f4f5f7', cheek: '#3a343b' },
}

const LEFT_EAR_PATH = `<path d="M100 84 C96 81 88 73 89 68 C90 62 96 60 102 63 C109 66 113 73 114 78 Z"/>`
const RIGHT_EAR_PATH = `<path d="M198 75 C197 69 200 58 206 55 C212 52 219 55 219 61 C219 67 211 76 207 81 Z"/>`
const RIGHT_EAR_NOTCHED_PATH = `<path d="M198 75 C197 69 200 58 206 55 C210 53 215 54 218 57 L210 64 L217 67 C214 72 210 77 207 81 Z"/>`
const TORSO_PATH = `<path d="M157 69 C179 68 202 73 219 83 C243 97 257 119 262 144 C266 164 265 185 259 199 C255 209 247 217 243 226 C240 242 229 255 213 264 C207 267 200 269 193 271 C192 277 189 281 184 281 C178 281 175 276 175 272 C163 274 146 274 135 272 C133 278 130 281 125 280 C120 280 117 275 117 269 C99 264 85 250 80 234 C78 226 79 220 74 214 C61 201 56 181 56 161 C56 137 63 117 79 99 C98 78 126 70 157 69 Z"/>`

function bodySvgFor(fur: MobFurId, scars: Set<MobScarKind>, hooded: boolean): string {
  const fill = FUR_COLORS[fur]?.fill ?? '#899fa5'
  // When wearing a hooded pajama, the pajama hood itself draws the ear silhouette (normal or deflated/slim).
  const leftEar = hooded || scars.has('ear_missing') ? '' : LEFT_EAR_PATH
  const rightEar = hooded ? '' : (scars.has('ear_notch') ? RIGHT_EAR_NOTCHED_PATH : RIGHT_EAR_PATH)
  return `<g fill="${fill}" stroke="#27252b" stroke-width="4.4" stroke-linejoin="round" stroke-linecap="round">${leftEar}${rightEar}${TORSO_PATH}</g>`
}

function handsSvgFor(fur: MobFurId, scars: Set<MobScarKind>, hooded: boolean): string {
  const fill = FUR_COLORS[fur]?.fill ?? '#899fa5'

  let leftHand = ''
  if (scars.has('arm_sling')) {
    // Under a hooded pajama, the left sleeve itself collapses slim & empty — no bare stump peeking out over fabric!
    if (!hooded) {
      leftHand = `<g stroke="#27252b" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M74 213 C71 217 71 224 75 227 C79 230 86 229 88 224 C89 220 87 215 84 213 Z" fill="#f4efe4"/>
        <path d="M73 219 L87 217 M74 224 L86 222" fill="none" stroke="#c7b9a4" stroke-width="2.2"/>
        <path d="M75 215 L69 211 M76 218 L68 219" fill="none" stroke="#f4efe4" stroke-width="3.2"/>
        <path d="M75 215 L69 211 M76 218 L68 219" fill="none" stroke="#27252b" stroke-width="1.6"/>
      </g>`
    }
  } else {
    leftHand = `<path d="M75 214 C73 218 72 224 74 228 C76 233 81 235 85 232 C88 230 89 225 89 222" fill="${fill}" stroke="#27252b" stroke-width="4.3" stroke-linecap="round" stroke-linejoin="round"/>`
  }

  const rightHand = scars.has('arm_hook')
    ? `<g stroke="#27252b" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">
        <path d="M236 215 L251 214 L250 227 L235 227 Z" fill="#9a7254"/>
        <path d="M244 226 C246 235 258 238 261 230 C263 224 256 221 253 224" fill="none" stroke="#8b9ba6" stroke-width="5.2"/>
        <path d="M244 226 C246 235 258 238 261 230 C263 224 256 221 253 224" fill="none" stroke="#27252b" stroke-width="2"/>
      </g>`
    : `<path d="M249 214 C252 221 251 227 247 231 C244 234 239 234 236 231 C234 228 234 225 235 222" fill="${fill}" stroke="#27252b" stroke-width="4.3" stroke-linecap="round" stroke-linejoin="round"/>`

  return `${leftHand}${rightHand}`
}

const CHEEK_HASHES_SVG = `<path d="M94 160 Q95 156 97 156 Q99 157 97 164 Q95 170 93 168 Q92 167 94 160 Z M101 159 Q103 154 105 156 Q106 158 104 164 Q103 168 101 167 Q99 166 101 159 Z M110 158 Q112 154 113 156 Q114 158 112 163 Q111 167 109 166 Q108 165 110 158 Z"/>
  <path d="M208 157 Q210 153 212 154 Q213 156 211 162 Q209 167 207 166 Q206 165 208 157 Z M216 156 Q218 152 220 154 Q221 155 219 161 Q217 166 215 165 Q214 164 216 156 Z M224 156 Q226 153 228 155 Q229 157 226 162 Q225 165 223 164 Q222 163 224 156 Z"/>`

function faceSvgForPose(pose: MobPose, fur: MobFurId): string {
  const cheek = FUR_COLORS[fur]?.cheek ?? '#27252b'
  if (pose === 'bust' || pose === 'fold') {
    return `<g fill="${cheek}">
      ${CHEEK_HASHES_SVG}
      <path d="M126 141 L141 147 L127 154 M194 141 L179 147 L193 154" fill="none" stroke="#27252b" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      <ellipse cx="161" cy="176" rx="5.5" ry="6.2" fill="#d7ab94" stroke="#27252b" stroke-width="2.7"/>
    </g>`
  }
  if (pose === 'win') {
    return `<g fill="${cheek}">
      ${CHEEK_HASHES_SVG}
      <path d="M126 146 Q135 137 144 146 M176 146 Q185 137 194 146" fill="none" stroke="#27252b" stroke-width="3.6" stroke-linecap="round"/>
      <path d="M153 171 Q161 183 169 171 Z" fill="#df9b94" stroke="#27252b" stroke-width="2.6" stroke-linejoin="round"/>
    </g>`
  }
  if (pose === 'raise') {
    return `<g fill="${cheek}">
      ${CHEEK_HASHES_SVG}
      <path d="M128 139 L145 144 M192 139 L175 144" fill="none" stroke="#27252b" stroke-width="3.4" stroke-linecap="round"/>
      <path d="M155 174 C155 170 167 170 167 175 C167 179 155 179 155 174 Z" fill="#d7ab94" stroke="#27252b" stroke-width="2.7"/>
    </g>`
  }
  if (pose === 'thinking') {
    return `<g fill="${cheek}">
      ${CHEEK_HASHES_SVG}
      <ellipse cx="161" cy="176" rx="3.4" ry="3.8" fill="#d7ab94" stroke="#27252b" stroke-width="2.5"/>
    </g>`
  }
  return `<g fill="${cheek}">
    ${CHEEK_HASHES_SVG}
    <path d="M157 175 C157 172 159 171 161 171 C164 171 165 173 165 175 C165 178 163 180 161 180 C158 180 157 178 157 175 Z" fill="#d7ab94" stroke="#27252b" stroke-width="2.7"/>
  </g>`
}

function scarOverlaysSvg(scars: Set<MobScarKind>, hooded: boolean): string {
  const parts: string[] = []
  if (scars.has('ear_notch') && !hooded) {
    parts.push(`<g stroke="#27252b" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
      <path d="M210 64 L216 61" stroke="#b65454" stroke-width="2.6"/>
      <g transform="translate(204 71) rotate(28)">
        <rect x="-10" y="-4" width="20" height="8" rx="3" fill="#e8c8a2"/>
        <rect x="-3.5" y="-3.5" width="7" height="7" rx="1" fill="#f6e3c8" stroke-width="1.3"/>
      </g>
    </g>`)
  }
  if (scars.has('ear_missing') && !hooded) {
    parts.push(`<g stroke="#27252b" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M84 85 C82 76 91 67 104 68 C113 69 119 76 117 85 C111 91 92 94 84 85 Z" fill="#f6f1e6"/>
      <path d="M88 77 Q102 72 115 78 M87 83 Q101 80 114 85" fill="none" stroke="#c8baa6" stroke-width="2.2"/>
      <circle cx="99" cy="79" r="3.4" fill="#c96e68" stroke="none" opacity="0.65"/>
      <path d="M111 71 L117 77 M117 71 L111 77" stroke="#b5a48e" stroke-width="2"/>
    </g>`)
  }
  if (scars.has('bandage_head')) {
    // Under a hooded pajama, tuck the forehead bandage cleanly inside the face opening so it never overlaps the hood!
    const bandPath = hooded
      ? `<path d="M90 112 C116 95 162 88 218 99 L224 114 C168 102 120 110 94 125 Z" fill="#f6f1e6"/>
         <path d="M104 108 Q152 98 214 106 M99 116 Q148 106 218 112" fill="none" stroke="#cabca7" stroke-width="1.9"/>`
      : `<path d="M77 108 C105 90 160 80 225 94 L232 110 C168 96 112 106 82 124 Z" fill="#f6f1e6"/>
         <path d="M95 103 Q145 92 218 102 M89 112 Q140 100 224 108" fill="none" stroke="#cabca7" stroke-width="1.9"/>`
    parts.push(`<g stroke="#27252b" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
      ${bandPath}
      <g transform="translate(206 177) rotate(-14)">
        <rect x="-13" y="-5" width="26" height="10" rx="4" fill="#e9c7a0" stroke-width="2.4"/>
        <rect x="-4.5" y="-4.5" width="9" height="9" rx="1.2" fill="#f7e4cb" stroke-width="1.3"/>
      </g>
    </g>`)
  }
  if (scars.has('stitch_body')) {
    const torsoStitch = hooded
      ? ''
      : `<path d="M112 238 Q128 248 144 244"/>
         <path d="M118 237 L115 246 M128 240 L126 249 M138 240 L139 249"/>`
    parts.push(`<g fill="none" stroke="#2c242c" stroke-width="2.7" stroke-linecap="round">
      <path d="M98 115 Q107 128 116 140"/>
      <path d="M96 123 L105 117 M101 130 L110 124 M106 137 L115 131"/>
      <path d="M188 188 Q203 191 217 184"/>
      <path d="M194 184 L192 193 M204 184 L203 193 M213 181 L214 190"/>
      ${torsoStitch}
    </g>`)
  }
  if (scars.has('hollow_crack')) {
    const upper = hooded
      ? `<path d="M104 97 L112 108 L104 121 L117 134 L112 145" fill="none" stroke="#cbb8f5" stroke-width="6" opacity="0.5"/>
         <path d="M104 97 L112 108 L104 121 L117 134 L112 145 M112 108 L124 113 M104 121 L93 127" fill="none" stroke="#221e28" stroke-width="2.9"/>`
      : `<path d="M97 82 L109 102 L101 117 L116 131 L111 144" fill="none" stroke="#cbb8f5" stroke-width="6.5" opacity="0.5"/>
         <path d="M97 82 L109 102 L101 117 L116 131 L111 144 M109 102 L123 108 M101 117 L89 124" fill="none" stroke="#221e28" stroke-width="3"/>`
    const lower = hooded
      ? `<path d="M233 179 L221 186 L215 197 L204 201" fill="none" stroke="#cbb8f5" stroke-width="5.2" opacity="0.45"/>
         <path d="M233 179 L221 186 L215 197 L204 201 M221 186 L226 196" fill="none" stroke="#221e28" stroke-width="2.5"/>`
      : `<path d="M239 178 L223 186 L217 199 L204 203" fill="none" stroke="#cbb8f5" stroke-width="5.5" opacity="0.45"/>
         <path d="M239 178 L223 186 L217 199 L204 203 M223 186 L229 197" fill="none" stroke="#221e28" stroke-width="2.6"/>`
    parts.push(`<g stroke-linecap="round" stroke-linejoin="round">${upper}${lower}</g>`)
  }
  return parts.join('')
}

export const FACE_SVG: Record<MobFaceId, string> = {
  none: '',
  blush: `<g fill="#f09ca8" opacity="0.55">
    <ellipse cx="105" cy="166" rx="16" ry="9"/>
    <ellipse cx="215" cy="164" rx="16" ry="9"/>
  </g>`,
  bandaid: `<g transform="translate(160 156) rotate(-5)" stroke="#2b262d" stroke-width="2.4" stroke-linejoin="round">
    <rect x="-15" y="-5.5" width="30" height="11" rx="4.5" fill="#e9c59d"/>
    <rect x="-5" y="-5" width="10" height="10" rx="1.2" fill="#f7e3c8" stroke-width="1.4"/>
    <circle cx="-10" cy="-2" r="0.9" fill="#b38960" stroke="none"/>
    <circle cx="-10" cy="2" r="0.9" fill="#b38960" stroke="none"/>
    <circle cx="10" cy="-2" r="0.9" fill="#b38960" stroke="none"/>
    <circle cx="10" cy="2" r="0.9" fill="#b38960" stroke="none"/>
  </g>`,
  dark_circles: `<g>
    <path d="M123 155 Q134 162 145 155 M175 155 Q186 162 197 155" fill="none" stroke="#534966" stroke-width="3.2" stroke-linecap="round" opacity="0.82"/>
    <path d="M125 159 Q134 164 143 159 M177 159 Q186 164 195 159" fill="none" stroke="#6f6582" stroke-width="1.8" stroke-linecap="round" opacity="0.65"/>
    <path d="M229 124 C225 132 223 137 226 141 C229 144 234 143 235 138 C236 134 232 129 229 124 Z" fill="#9cd3ee" stroke="#27252b" stroke-width="2.3" stroke-linejoin="round"/>
  </g>`,
  glasses_round: `<g fill="none" stroke="#2a262f" stroke-width="3.2" stroke-linecap="round">
    <circle cx="135" cy="146" r="16" fill="#ffffff" fill-opacity="0.22"/>
    <circle cx="185" cy="146" r="16" fill="#ffffff" fill-opacity="0.22"/>
    <path d="M151 146 Q160 142 169 146"/>
    <path d="M119 144 L95 138 M201 144 L225 138" stroke-width="2.6"/>
  </g>`,
  eyepatch: `<g stroke="#221e26" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
    <path d="M90 120 L132 142 M148 140 L216 99" fill="none" stroke="#2b262f" stroke-width="3.4"/>
    <path d="M117 136 C120 130 146 131 150 139 C153 151 144 162 132 161 C120 160 115 147 117 136 Z" fill="#2e2a33"/>
    <path d="M124 141 Q132 137 141 141" fill="none" stroke="#5b5463" stroke-width="2"/>
  </g>`,
  sunglasses: `<g stroke="#1f1c23" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round">
    <path d="M114 136 H153 L149 156 Q133 162 118 156 Z" fill="#262831"/>
    <path d="M167 136 H206 L202 156 Q187 162 171 156 Z" fill="#262831"/>
    <path d="M153 141 Q160 138 167 141 M114 139 L94 135 M206 139 L226 135" fill="none"/>
    <path d="M122 140 L128 152 M175 140 L181 152" stroke="#7d8699" stroke-width="2.4"/>
  </g>`,
  monocle: `<g stroke-linecap="round" stroke-linejoin="round">
    <circle cx="185" cy="146" r="17" fill="#fff7d8" fill-opacity="0.22" stroke="#dfb24c" stroke-width="3.5"/>
    <circle cx="185" cy="146" r="17" fill="none" stroke="#4c3818" stroke-width="1.3"/>
    <path d="M202 150 C210 166 208 186 196 202" fill="none" stroke="#dfb24c" stroke-width="2.2" stroke-dasharray="3 3"/>
  </g>`,
  parallel_eyes: `<g stroke="#241f27" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
    <ellipse cx="135" cy="146" rx="13" ry="12.5" fill="#f3ebd8"/>
    <ellipse cx="185" cy="146" rx="13" ry="12.5" fill="#f3ebd8"/>
    <circle cx="136" cy="148" r="8.2" fill="#e2d4be" stroke-width="2.3"/>
    <circle cx="184" cy="148" r="8.2" fill="#e2d4be" stroke-width="2.3"/>
    <path d="M135 155 C132 152 133 147 137 148 C140 149 139 153 136 153" fill="none" stroke-width="2.4"/>
    <path d="M185 155 C188 152 187 147 183 148 C180 149 181 153 184 153" fill="none" stroke-width="2.4"/>
  </g>`,
}

// Dynamic hooded pajama geometry: any missing/notched ear or missing/hooked limb causes
// the overlapping ear hood or sleeve to collapse slim & hollow with delicate cloth-fold creases!
function pajamaLayer(fill: string, seam: string, scars: Set<MobScarKind>): string {
  const leftEarDeflated = scars.has('ear_missing')
  const rightEarPinched = scars.has('ear_notch')
  const leftArmDeflated = scars.has('arm_sling')
  const rightArmSlim = scars.has('arm_hook')

  const leftEarSeg = leftEarDeflated
    ? 'C 89,75 81,74 80,69 C 79,64 89,64 99,66 C 107,68 113,67 118,67'
    : 'C 91,73 84,66 85,60 C 86,51 96,49 103,52 C 111,55 115,62 118,67'

  const rightEarSeg = rightEarPinched
    ? 'C 196,58 200,51 206,51 C 212,51 215,55 212,60 C 217,63 220,68 217,73'
    : 'C 195,56 197,46 205,44 C 215,40 226,47 225,56 C 225,63 220,68 217,73'

  const rightSleeveSeg = rightArmSlim
    ? 'Q 252,216 250,223 Q 248,233 243,238'
    : 'Q 255,216 256,224 Q 254,237 244,240'

  const leftSleeveSeg = leftArmDeflated
    ? 'C 70,242 66,237 68,229 C 70,223 68,215 62,210'
    : 'Q 64,238 66,224 Q 66,217 62,210'

  const creases: string[] = []
  if (leftEarDeflated) {
    // Limp hollow folded-over ear pocket crease lines
    creases.push(`<path d="M89 69 Q99 67 110 70 M93 73 Q102 71 110 74" stroke-width="2.1"/>`)
  }
  if (rightEarPinched) {
    // Slight hollow pinch fold on the notched right ear hood
    creases.push(`<path d="M201 57 Q206 60 210 65 M204 54 Q208 56 210 60" stroke-width="1.9"/>`)
  }
  if (leftArmDeflated) {
    // Slim empty dangling sleeve drape folds + flat cuff crease
    creases.push(`<path d="M76 218 Q73 227 76 236 M82 221 Q79 229 81 237 M73 232 Q77 234 82 234" stroke-width="2.0"/>`)
  }
  if (rightArmSlim) {
    // Slimmed right sleeve cuff gripping the wooden prosthesis
    creases.push(`<path d="M245 217 Q246 226 242 234" stroke-width="1.9"/>`)
  }

  return `<g transform="translate(-161 -214)"><path d="M 94,77 ${leftEarSeg} C 143,59 171,59 193,64 ${rightEarSeg} C 243,86 263,110 269,139 C 276,168 271,195 258,211 ${rightSleeveSeg} C 239,254 225,267 203,272 C 181,278 145,280 120,274 C 98,269 82,257 76,241 ${leftSleeveSeg} C 51,195 47,178 48,156 C 49,122 65,94 94,77 Z M 158,86 C 198,84 232,106 243,137 C 251,160 247,181 230,194 C 215,206 189,210 158,211 C 128,212 99,206 84,192 C 69,178 66,158 72,136 C 81,106 116,87 158,86 Z" fill="${fill}" fill-rule="evenodd" stroke="#302b32" stroke-width="4.3" stroke-linejoin="round"/><g fill="none" stroke="${seam}" stroke-linecap="round"><path d="M80 193 C96 210 125 217 157 216 C189 216 217 211 234 196" stroke-width="2.2"/><path d="M162 217 Q165 244 164 269 M98 258 Q114 270 139 271 M186 270 Q208 268 222 258" stroke-width="1.9"/>${creases.join('')}</g><g stroke="#302b32" stroke-width="2.6" fill="#fff0cc"><circle cx="159" cy="228" r="4.2"/><circle cx="159.8" cy="247" r="4.1"/></g><g fill="#302b32"><circle cx="159" cy="228" r="1.05"/><circle cx="159.8" cy="247" r="1.05"/></g></g>`
}

const STATIC_GARMENT_SVG: Partial<Record<MobGarmentId, string>> = {
  none: '',
  tattered: `<g transform="translate(-161 -214)" stroke="#2f2a31" stroke-width="4.1" stroke-linejoin="round" stroke-linecap="round">
    <path d="M76 201 C103 216 217 216 244 201 L252 224 L242 234 L237 254 L222 263 L212 253 L200 268 L184 262 L173 273 L154 265 L139 274 L126 261 L110 267 L97 256 L82 246 L77 232 L68 223 Z" fill="#9a95a3"/>
    <path d="M160 214 Q162 242 160 265" fill="none" stroke="#6c6776" stroke-width="2.2"/>
    <circle cx="159" cy="227" r="4" fill="#d9cbb1" stroke-width="2.4"/>
    <path d="M155 243 L163 250 M163 243 L155 250" fill="none" stroke="#47414b" stroke-width="2.2"/>
    <rect x="103" y="230" width="24" height="19" rx="3" fill="#c7b79b" stroke-width="2.4" transform="rotate(-7 115 240)"/>
    <path d="M101 235 L106 234 M124 233 L129 232 M113 227 L114 232 M115 247 L116 252" fill="none" stroke="#4a403a" stroke-width="2"/>
  </g>`,
  hospital: `<g transform="translate(-161 -214)" stroke="#2f2a31" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
    <path d="M76 202 C106 217 214 217 244 202 L248 232 C241 253 224 268 196 273 C172 277 146 277 122 272 C95 267 79 253 73 232 Z" fill="#dce9ed"/>
    <g stroke="#9ebcc7" stroke-width="2.2" fill="none">
      <path d="M100 212 V262 M118 216 V270 M136 218 V273 M154 218 V274 M172 218 V274 M190 218 V272 M208 215 V266 M224 211 V256"/>
    </g>
    <path d="M132 211 L160 233 L188 211" fill="none" stroke="#2f2a31" stroke-width="3.2"/>
    <rect x="184" y="233" width="22" height="18" rx="3" fill="#eef6f8" stroke-width="2.2"/>
    <path d="M195 237 V247 M190 242 H200" stroke="#cf5c5c" stroke-width="2.8"/>
  </g>`,
  patched_coat: `<g transform="translate(-161 -214)" stroke="#2d282c" stroke-width="4.2" stroke-linejoin="round" stroke-linecap="round">
    <path d="M70 198 C104 215 216 215 250 198 L264 235 L252 244 L244 263 L223 269 L212 259 L196 274 L173 270 L160 278 L142 269 L123 274 L106 260 L88 265 L76 244 L61 236 Z" fill="#77715c"/>
    <path d="M114 208 Q160 225 206 208" fill="none" stroke="#504b3d" stroke-width="3.2"/>
    <path d="M159 221 V274" fill="none" stroke="#474337" stroke-width="2.6"/>
    <circle cx="159" cy="221" r="6" fill="#bfa174" stroke-width="2.5"/>
    <path d="M196 238 L220 234 L222 254 L198 257 Z" fill="#9c8b6e" stroke-width="2.3"/>
    <path d="M202 234 V239 M215 232 V237 M195 247 H200" stroke="#3c342b" stroke-width="2"/>
  </g>`,
  parallel_cloak: `<g transform="translate(-161 -214)" stroke="#1e1c24" stroke-width="4.2" stroke-linejoin="round" stroke-linecap="round">
    <path d="M68 194 C98 214 222 214 252 194 L268 238 L254 248 L244 268 L216 274 L203 263 L187 277 L160 271 L133 277 L117 263 L100 272 L76 250 L58 238 Z" fill="#323440"/>
    <path d="M142 214 L160 270 L178 214 Z" fill="#7c2f3b" stroke-width="2.8"/>
    <path d="M112 204 L144 226 L133 208 M208 204 L176 226 L187 208" fill="#464959" stroke-width="3"/>
    <path d="M148 220 H172" stroke="#c7ccd6" stroke-width="3.2"/>
    <circle cx="148" cy="220" r="3.5" fill="#d9dfe8" stroke-width="2"/>
    <circle cx="172" cy="220" r="3.5" fill="#d9dfe8" stroke-width="2"/>
  </g>`,
  tuxedo: `<g transform="translate(-161 -214)" stroke="#222128" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
    <path d="M74 202 C104 217 216 217 246 202 L250 233 C242 254 224 269 196 274 C172 278 148 278 124 274 C96 269 78 254 70 233 Z" fill="#282b36"/>
    <path d="M138 212 L160 250 L182 212 Z" fill="#f5f3ec" stroke-width="2.8"/>
    <path d="M138 212 L127 224 L145 234 L160 250 M182 212 L193 224 L175 234 L160 250" fill="#3c4050" stroke-width="2.6"/>
    <path d="M148 214 L160 220 L172 214 L172 225 L160 221 L148 225 Z" fill="#c93e4c" stroke-width="2.4"/>
    <circle cx="160" cy="220" r="3.2" fill="#e05664" stroke-width="2"/>
    <path d="M196 234 L208 228 L213 237 Z" fill="#f0c869" stroke-width="2"/>
  </g>`,
  anoko_apron: `<g transform="translate(-161 -214)" stroke="#232128" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
    <path d="M74 202 C104 217 216 217 246 202 L250 233 C242 254 224 269 196 274 C172 278 148 278 124 274 C96 269 78 254 70 233 Z" fill="#235b47"/>
    <path d="M142 212 L160 236 L178 212 Z" fill="#f8f5ea" stroke-width="2.8"/>
    <path d="M147 215 L160 221 L173 215 L173 226 L160 222 L147 226 Z" fill="#a82c38" stroke-width="2.4"/>
    <circle cx="160" cy="245" r="3.8" fill="#f2c966" stroke-width="2.2"/>
    <circle cx="160" cy="260" r="3.8" fill="#f2c966" stroke-width="2.2"/>
  </g>`,
  royal_cape: `<g transform="translate(-161 -214)" stroke="#272028" stroke-width="4.2" stroke-linejoin="round" stroke-linecap="round">
    <path d="M68 197 C100 215 220 215 252 197 L264 238 C252 260 228 273 196 277 C172 280 148 280 124 277 C92 273 68 260 56 238 Z" fill="#702744"/>
    <path d="M84 202 C102 222 128 228 160 227 C192 228 218 222 236 202 C226 197 212 204 196 208 C172 213 148 213 124 208 C108 204 94 197 84 202 Z" fill="#f6eedc" stroke-width="3.2"/>
    <circle cx="114" cy="214" r="2.2" fill="#2b242c" stroke="none"/>
    <circle cx="140" cy="219" r="2.2" fill="#2b242c" stroke="none"/>
    <circle cx="180" cy="219" r="2.2" fill="#2b242c" stroke="none"/>
    <circle cx="206" cy="214" r="2.2" fill="#2b242c" stroke="none"/>
    <circle cx="160" cy="224" r="7.5" fill="#f1c357" stroke-width="2.6"/>
    <circle cx="160" cy="224" r="3.5" fill="#c9364a" stroke-width="1.6"/>
  </g>`,
}

function garmentSvgFor(garment: MobGarmentId, scars: Set<MobScarKind>): string {
  const pajama = HOODED_PAJAMA_COLORS[garment]
  if (pajama) return pajamaLayer(pajama.fill, pajama.seam, scars)
  return STATIC_GARMENT_SVG[garment] ?? ''
}

export const MARK_SVG: Record<MobMarkId, string> = {
  plain: '',
  moon: `<g transform="translate(-161 -214)"><path d="M202 220 C195 217 186 222 186 230 C186 239 197 243 203 236 C195 237 191 229 196 223 Q199 221 202 220 Z" fill="#ffe7a4" stroke="#66515b" stroke-width="1.8" stroke-linejoin="round"/></g>`,
  star: `<g transform="translate(-161 -214)"><path d="M196 217 Q197 216 198 219 L200 224 L206 225 Q208 225 207 227 L202 231 L203 237 Q203 239 201 238 L196 235 L190 238 Q188 239 189 236 L190 231 L185 227 Q184 225 186 225 L192 224 Z" fill="#fff3c8" stroke="#66515b" stroke-width="1.8" stroke-linejoin="round"/></g>`,
  patch_x: `<g transform="translate(-161 -214)" stroke="#4d3f39" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <rect x="184" y="220" width="22" height="19" rx="3" fill="#d8c5a3" transform="rotate(6 195 230)"/>
    <path d="M191 225 L199 234 M199 225 L191 234"/>
  </g>`,
  claw_mark: `<g transform="translate(-161 -214)" stroke-linecap="round">
    <path d="M180 220 L201 241 M188 217 L209 238 M196 216 L214 234" stroke="#7d252d" stroke-width="3.4"/>
    <path d="M180 220 L201 241 M188 217 L209 238 M196 216 L214 234" stroke="#241c21" stroke-width="1.3"/>
  </g>`,
  gold_emblem: `<g transform="translate(-161 -214)" stroke="#614617" stroke-width="1.8" stroke-linejoin="round">
    <circle cx="195" cy="224" r="5" fill="#f3ca63"/>
    <circle cx="190" cy="231" r="5" fill="#f3ca63"/>
    <circle cx="200" cy="231" r="5" fill="#f3ca63"/>
    <path d="M195 233 L193 241 H197 Z" fill="#e0ad42"/>
  </g>`,
}

// Local to #accessory-head translate(161 72) in V02 and AnokoHatDrop.
export const HAT_SVG: Record<MobHatId, string> = {
  none: '',
  beanie: `<g stroke="#332e36" stroke-width="3.7" stroke-linecap="round" stroke-linejoin="round"><path fill="#cb796e" d="M-56 -4 C-58 -23 -46 -44 -29 -53 Q-17 -59 -6 -55 C15 -55 35 -40 43 -18 L47 -4 Q2 10 -56 1 Z"/><path fill="none" stroke="#ab5b5b" stroke-width="2.1" d="M-30 -48 Q-45 -31 -44 -13 M-17 -50 Q-29 -34 -29 -15 M-5 -49 Q-12 -36 -12 -17 M6 -48 Q9 -36 8 -19 M19 -43 Q26 -32 27 -20"/><path fill="#f5d5ae" d="M-25 -55 Q-29 -61 -24 -64 Q-23 -70 -17 -68 Q-12 -72 -8 -66 Q-1 -66 -2 -60 Q2 -54 -5 -51 Q-8 -45 -14 -49 Q-22 -46 -25 -55Z"/><path fill="#e39b88" d="M-57 -11 Q-7 -25 44 -14 Q50 -13 50 -8 L50 1 Q49 5 45 6 Q-7 -2 -55 13 Q-60 13 -60 7 L-61 -4 Q-61 -9 -57 -11Z"/><path fill="none" stroke="#bb736b" stroke-width="2.3" d="M-50 -6l1 11 M-39 -9l1 11 M-27 -12l1 11 M-14 -14l1 11 M0 -14v10 M14 -14v10 M28 -12v10 M40 -10v10"/></g>`,
  beret: `<g stroke="#332e36" stroke-width="3.7" stroke-linecap="round" stroke-linejoin="round"><path d="M-18 -43 Q-25 -54 -18 -58 Q-15 -60 -12 -57 Q-9 -56 -11 -52 L-11 -44Z" fill="#755068"/><path fill="#936581" d="M-61 -1 Q-5 -16 42 -20 L45 -5 Q10 8 -51 13 Q-60 11 -61 -1Z"/><path fill="#ba86a0" d="M-64 4 C-82 4 -86 -8 -76 -21 C-63 -38 -44 -47 -18 -49 C1 -52 23 -46 37 -38 C50 -30 61 -31 59 -21 C55 -10 28 -9 9 -7 C-19 -4 -44 8 -64 4Z"/><path d="M-62 -20 Q-52 -32 -39 -35" stroke="#d5acc0" stroke-width="3" fill="none"/></g>`,
  bucket: `<g stroke="#332e36" stroke-width="3.7" stroke-linecap="round" stroke-linejoin="round"><path fill="#89a68e" d="M-67 -8 L-55 -47 Q-54 -52 -47 -53 Q-3 -59 43 -52 Q49 -51 51 -45 L63 -7 Q3 8 -67 -8Z"/><path fill="#637f70" d="M-64 -18 Q-3 -9 60 -20 L64 -8 Q1 6 -68 -7Z" stroke-width="2.5"/><path fill="#a9c0a4" d="M-68 -11 Q-2 -1 63 -13 Q69 -14 73 -9 L87 7 Q91 13 84 15 Q51 16 27 13 Q7 10 -14 13 Q-49 21 -82 16 Q-91 14 -85 7 L-74 -7 Q-72 -10 -68 -11Z"/><path d="M-77 9 Q-49 14 -16 8 Q7 4 28 7 Q55 11 77 9" stroke="#7e9982" stroke-width="1.8" fill="none"/></g>`,
  cap: `<g stroke="#332e36" stroke-width="3.7" stroke-linecap="round" stroke-linejoin="round"><path fill="#597d9b" d="M-66 2 C-69 -19 -51 -43 -26 -48 C-1 -57 23 -46 37 -31 Q51 -17 51 -2 Q14 3 -7 8 Q-46 14 -63 9Z"/><path d="M-19 -46 Q-36 -28 -34 2 M-14 -46 Q7 -34 18 -8" fill="none" stroke="#365670" stroke-width="2.4"/><ellipse cx="-18" cy="-48" rx="7" ry="3.8" fill="#d3b580" stroke-width="2.6"/><path fill="#42637b" d="M5 5 Q24 -11 49 -12 Q72 -13 88 -8 Q95 -5 91 -1 Q87 3 72 4 L34 8 Q13 14 5 5Z"/><path fill="#f2d6a2" d="M-6 -23l5 -8 7 7 -5 9Z" stroke-width="2"/></g>`,
  tattered_hood: `<g stroke="#2a262e" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">
    <path d="M-64 8 C-66 -22 -44 -50 -6 -54 C28 -57 54 -36 62 -4 L54 11 L41 2 L24 9 L6 1 L-16 11 L-35 2 L-51 12 Z" fill="#6f6c66"/>
    <path d="M-40 -38 Q-12 -48 24 -38" fill="none" stroke="#4f4c46" stroke-width="2.4"/>
    <rect x="-26" y="-33" width="20" height="15" rx="2.5" fill="#9a8b76" stroke-width="2.2" transform="rotate(-8 -16 -26)"/>
    <path d="M-21 -29 L-13 -22 M-13 -29 L-21 -22" stroke="#40372f" stroke-width="2"/>
  </g>`,
  paper_bag: `<g stroke="#342820" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
    <path d="M-54 -56 L50 -58 L60 8 L44 1 L30 11 L12 2 L-5 12 L-24 2 L-40 11 L-58 3 Z" fill="#c79e6e"/>
    <path d="M-44 -56 L-36 -43 L-50 -36 M38 -56 L32 -40 L48 -33" fill="none" stroke="#9c754b" stroke-width="2.2"/>
    <ellipse cx="-20" cy="-22" rx="7.5" ry="6.5" fill="#2d2320"/>
    <ellipse cx="18" cy="-23" rx="7.5" ry="6.5" fill="#2d2320"/>
    <path d="M-7 -9 Q0 -4 7 -9" fill="none" stroke="#6c4d32" stroke-width="2.2"/>
  </g>`,
  top_hat: `<g stroke="#201e26" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">
    <path d="M-44 -6 L-38 -64 Q0 -70 38 -64 L44 -6 Z" fill="#2c2e38"/>
    <path d="M-42 -20 Q0 -14 42 -20 L44 -7 Q0 -1 -44 -7 Z" fill="#a82c3a"/>
    <rect x="-8" y="-19" width="16" height="12" rx="2" fill="#f0c55b" stroke-width="2.2"/>
    <path d="M-76 -1 Q0 12 76 -1 Q80 4 72 8 Q0 20 -72 8 Q-80 4 -76 -1 Z" fill="#252730"/>
    <path d="M-28 -55 L-25 -24" stroke="#4c5060" stroke-width="3"/>
  </g>`,
  anoko_band: `<g stroke="#262228" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">
    <path d="M-60 4 C-46 -28 46 -28 60 4" fill="none" stroke="#3c3742" stroke-width="6.5"/>
    <path d="M-48 -14 C-56 -24 -52 -40 -40 -40 C-31 -40 -26 -30 -28 -21 Z" fill="#faf9f6"/>
    <path d="M48 -14 C56 -24 52 -40 40 -40 C31 -40 26 -30 28 -21 Z" fill="#faf9f6"/>
    <path d="M-11 -18 C-7 -35 -2 -44 0 -46 C2 -44 7 -35 11 -18 Q0 -14 -11 -18 Z" fill="#f5b88c"/>
  </g>`,
  crown: `<g stroke="#3c2a12" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
    <path d="M-48 -2 L-56 -44 L-26 -24 L0 -54 L26 -24 L56 -44 L48 -2 Q0 10 -48 -2 Z" fill="#f3c654"/>
    <path d="M-46 -10 Q0 0 46 -10 L48 -2 Q0 10 -48 -2 Z" fill="#d9a133"/>
    <circle cx="-56" cy="-46" r="5" fill="#ffe694" stroke-width="2.5"/>
    <circle cx="0" cy="-56" r="6" fill="#ffe694" stroke-width="2.5"/>
    <circle cx="56" cy="-46" r="5" fill="#ffe694" stroke-width="2.5"/>
    <circle cx="0" cy="-16" r="6" fill="#d4394b" stroke-width="2.2"/>
    <circle cx="-26" cy="-12" r="4.5" fill="#2e9a6b" stroke-width="2"/>
    <circle cx="26" cy="-12" r="4.5" fill="#3a7bd5" stroke-width="2"/>
  </g>`,
}

export const WATCH_SVG: Record<MobWatchId, string> = {
  none: '',
  'gold-watch': `<g stroke="#322d37" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" transform="translate(-2 -7) rotate(16)"><rect x="-13" y="-6" width="24" height="12" rx="4" fill="#c69640"/><path d="M-10 -4v8 M8 -4v8" fill="none" stroke="#ffe4a0" stroke-width="2"/><circle r="9.8" fill="#e8b955"/><circle r="6.8" fill="#fff0c9" stroke="#916838" stroke-width="1.3"/><path d="M-3 -2.8 0 0 3.4 -4.1" fill="none" stroke-width="1.8"/><circle r="1.15" stroke="none" fill="#664729"/></g>`,
  wrist_bandage: `<g stroke="#322d37" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" transform="translate(-2 -6) rotate(14)">
    <rect x="-13" y="-7" width="26" height="14" rx="4" fill="#f5efe4"/>
    <path d="M-11 -2 L11 -4 M-11 3 L11 1" fill="none" stroke="#c8b9a3" stroke-width="2"/>
  </g>`,
  chain_shackle: `<g stroke="#24232a" stroke-width="2.9" stroke-linecap="round" stroke-linejoin="round" transform="translate(-2 -6) rotate(16)">
    <rect x="-13" y="-6.5" width="26" height="13" rx="3.5" fill="#6d7682"/>
    <circle cx="-7" cy="0" r="1.8" fill="#3a404a" stroke="none"/>
    <circle cx="7" cy="0" r="1.8" fill="#3a404a" stroke="none"/>
    <ellipse cx="-8" cy="14" rx="4.5" ry="7" fill="none" stroke="#5c6470" stroke-width="3.2"/>
    <ellipse cx="-14" cy="24" rx="4.5" ry="6.5" fill="none" stroke="#5c6470" stroke-width="3.2" transform="rotate(24 -14 24)"/>
  </g>`,
}

export const PROP_SVG: Record<MobPropId, string> = {
  none: '',
  microphone: `<g stroke="#322d37" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" transform="rotate(-43)"><path d="M-4 -4 L-6 -37 Q0 -41 6 -37 L4 -4 M-3.8 6 L-3 11 Q0 14 3 11 L3.8 6" fill="#776c89"/><ellipse cy="-48" rx="12" ry="15" fill="#534b5f"/><path d="M-11 -47 Q0 -42 11 -47" fill="none" stroke="#cbced7" stroke-width="3.3"/><path d="M-6 -54l2 -3 M0 -54l2 -4 M6 -53l1 -2" stroke="#a59aa9" stroke-width="2"/><path d="M-4 -33h8" stroke="#eccf97" stroke-width="3"/></g>`,
  nunchaku: `<g stroke="#322d37" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" transform="translate(0 0)"><path d="M4 -48 C8 -57 20 -58 27 -50 C31 -46 33 -40 35 -36" fill="none" stroke-width="3.5"/><path d="M8 -53l2 4 M16 -55l1 4 M25 -51l-2 3 M31 -44l-3 1" stroke="#9cabb5" stroke-width="2"/><g transform="rotate(6)"><rect x="-4.7" y="-49" width="10" height="44" rx="4" fill="#ba735f"/><path d="M-4.4 5 h9.4 v3 q0 4 -5 4 q-4.4 0 -4.4 -4Z" fill="#ba735f"/><path d="M-3 -43h6 M-3 -39h6" stroke="#f5d8a0" stroke-width="2.4"/></g><g transform="translate(35 -36) rotate(-10)"><rect x="-4.8" y="0" width="10" height="55" rx="4" fill="#ba735f"/><path d="M-3 6h6 M-3 10h6 M-3 49h6" stroke="#f5d8a0" stroke-width="2.4"/></g></g>`,
  sasumata: `<g stroke="#322d37" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" transform="rotate(22)"><path d="M-3 -5 V-79 H3 V-5 M-3 6 V20 Q0 24 3 20 V6" fill="#d2bb90"/><path d="M-4 -77 L-4 -83 C-17 -87 -24 -99 -24 -109 Q-24 -113 -20 -112 Q-17 -112 -17 -108 C-15 -98 -9 -91 0 -89 C10 -91 16 -101 17 -109 Q18 -113 21 -113 Q25 -113 24 -108 C23 -96 15 -86 4 -83 L4 -77 Z" fill="#bdccd2"/><rect x="-4.5" y="-79" width="9" height="7" rx="1.8" fill="#8c9da7" stroke-width="2"/></g>`,
  broken_sasumata: `<g stroke="#2e2932" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" transform="rotate(22)">
    <path d="M-3 -5 V-79 H3 V-5 M-3 6 V17 L0 21 L3 15 V6" fill="#baa27a"/>
    <rect x="-5" y="-45" width="10" height="12" rx="1.5" fill="#f2eadc" stroke-width="2"/>
    <path d="M-4 -77 L-4 -83 C-17 -87 -24 -99 -24 -109 Q-24 -113 -20 -112 Q-17 -112 -17 -108 C-15 -98 -9 -91 0 -89 C6 -90 10 -93 13 -97 L8 -98 L14 -102 L18 -96 C14 -89 9 -85 4 -83 L4 -77 Z" fill="#9da9b0"/>
    <rect x="-4.5" y="-79" width="9" height="7" rx="1.8" fill="#77848c" stroke-width="2"/>
  </g>`,
  coffee_mug: `<g stroke="#2d272e" stroke-width="2.9" stroke-linecap="round" stroke-linejoin="round" transform="translate(8 -10)">
    <path d="M12 -12 C21 -12 21 3 12 3" fill="none" stroke-width="3.2"/>
    <rect x="-12" y="-17" width="24" height="25" rx="4" fill="#f3ead8"/>
    <ellipse cx="0" cy="-16" rx="10" ry="3" fill="#6b442a" stroke-width="2"/>
    <path d="M-4 -23 Q-7 -29 -3 -34 M4 -24 Q1 -30 5 -35" fill="none" stroke="#d8e3e8" stroke-width="2.2"/>
  </g>`,
  lantern: `<g stroke="#252229" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" transform="translate(10 -14)">
    <path d="M-6 -26 C-6 -35 6 -35 6 -26" fill="none"/>
    <path d="M-12 -22 H12 L9 -26 H-9 Z" fill="#545b66"/>
    <rect x="-10" y="-22" width="20" height="26" rx="3" fill="#ffe694" fill-opacity="0.72"/>
    <path d="M0 -15 C-4 -9 -3 -3 0 -2 C3 -3 4 -9 0 -15 Z" fill="#fff5cc" stroke="#e29a3b" stroke-width="1.8"/>
    <path d="M-10 -22 V4 M0 -22 V4 M10 -22 V4" fill="none" stroke="#49505a" stroke-width="2.2"/>
    <rect x="-12" y="4" width="24" height="6" rx="2" fill="#545b66"/>
  </g>`,
  chip_tower: `<g stroke="#2a242c" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" transform="translate(10 -4)">
    <ellipse cx="0" cy="6" rx="14" ry="5" fill="#2c7a56"/>
    <ellipse cx="0" cy="0" rx="14" ry="5" fill="#3ba372"/>
    <ellipse cx="0" cy="-7" rx="14" ry="5" fill="#b33443"/>
    <ellipse cx="0" cy="-13" rx="14" ry="5" fill="#db4c5c"/>
    <ellipse cx="0" cy="-20" rx="14" ry="5" fill="#d9a536"/>
    <ellipse cx="0" cy="-26" rx="14" ry="5" fill="#f5cf64"/>
    <ellipse cx="0" cy="-26" rx="8" ry="2.6" fill="none" stroke="#fff3c4" stroke-width="1.5"/>
  </g>`,
  gold_cane: `<g stroke="#292228" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" transform="rotate(18)">
    <path d="M-3 18 L-3 -72 L3 -72 L3 18 Q0 23 -3 18 Z" fill="#2e2d35"/>
    <rect x="-4" y="-76" width="8" height="10" rx="2" fill="#e6b647"/>
    <circle cx="0" cy="-84" r="10.5" fill="#f5cc62"/>
    <path d="M-4 -88 Q0 -91 4 -88" fill="none" stroke="#fff4c9" stroke-width="2.2"/>
  </g>`,
}

// Composes V02 body + garment + embroidery + face + multi-scar overlays + hands + wrist/right-hand props,
// strictly excluding the hat so #mob and #hat separate cleanly in 〈모자만 툭〉.
export function composeMobBodyInnerSvg(outfit: MobOutfit, pose: MobPose = 'idle'): string {
  const fur: MobFurId = outfit.fur ?? 'slate'
  const scarList = outfitScarsOf(outfit)
  const scars = new Set<MobScarKind>(scarList)
  const face: MobFaceId = outfit.face ?? 'none'
  const hooded = Boolean(HOODED_PAJAMA_COLORS[outfit.garment])
  const garment = garmentSvgFor(outfit.garment, scars)
  const mark = outfit.garment === 'none' ? '' : (MARK_SVG[outfit.mark] ?? '')
  const faceAcc = FACE_SVG[face] ?? ''
  // Hide wrist watch/accessory when left arm is missing under a deflated pajama sleeve
  const watch = scars.has('arm_sling') && (hooded || outfit.watch === 'gold-watch') ? '' : (WATCH_SVG[outfit.watch] ?? '')
  const prop = PROP_SVG[outfit.prop] ?? ''
  return [
    bodySvgFor(fur, scars, hooded),
    `<g transform="translate(161 214)">${garment}${mark}</g>`,
    faceSvgForPose(pose, fur),
    faceAcc,
    scarOverlaysSvg(scars, hooded),
    handsSvgFor(fur, scars, hooded),
    `<g transform="translate(83 228)">${watch}</g>`,
    `<g transform="translate(242 228)">${prop}</g>`,
  ].join('')
}

// Returns hat shapes local to translate(161 72), or empty string when wearing no hat.
export function composeHatInnerSvg(hat: MobHatId): string {
  return HAT_SVG[hat] ?? ''
}

export function previewItemInnerSvg(id: MobItemId): string {
  const entry = MOB_SHOP_CATALOG[id]
  const base: MobOutfit = {
    fur: 'slate',
    scars: [],
    garment: 'none',
    mark: 'plain',
    face: 'none',
    hat: 'none',
    watch: 'none',
    prop: 'none',
  }
  if (entry.slot === 'fur') {
    return composeMobBodyInnerSvg({ ...base, fur: entry.value as MobFurId }, 'idle')
  }
  if (entry.slot === 'scar') {
    const sc = entry.value as MobScarId
    return composeMobBodyInnerSvg({ ...base, scars: sc === 'none' ? [] : [sc] }, 'idle')
  }
  if (entry.slot === 'garment') {
    return composeMobBodyInnerSvg({ ...base, garment: entry.value as MobGarmentId }, 'idle')
  }
  if (entry.slot === 'mark') {
    return composeMobBodyInnerSvg({ ...base, garment: 'cream', mark: entry.value as MobMarkId }, 'idle')
  }
  if (entry.slot === 'face') {
    return composeMobBodyInnerSvg({ ...base, face: entry.value as MobFaceId }, 'idle')
  }
  if (entry.slot === 'watch') {
    return composeMobBodyInnerSvg({ ...base, garment: 'cream', watch: entry.value as MobWatchId }, 'idle')
  }
  if (entry.slot === 'prop') {
    return composeMobBodyInnerSvg({ ...base, garment: 'cream', prop: entry.value as MobPropId }, 'idle')
  }
  return (
    composeMobBodyInnerSvg({ ...base, garment: 'cream' }, 'idle')
    + `<g transform="translate(161 72)">${composeHatInnerSvg(entry.value as MobHatId)}</g>`
  )
}
