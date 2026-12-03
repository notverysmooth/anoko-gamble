import manifest from './asset-manifest.json'

function artUrl(file: string) {
  return file.startsWith('../') ? file : './' + file
}

export const art = new Map(manifest.assets.map(asset => [asset.id, asset]))
export const tableArt = './assets/table_felt.png'

export const assetIcons = {
  goldCoin: './assets/icons/gold-coin.png',
  goldCoinStack: './assets/icons/gold-coin-stack.png',
  goldBar: './assets/icons/gold-bar.png',
  bond: './assets/icons/bond.png',
  vault: './assets/icons/vault.png',
  stamp: './assets/icons/stamp.png',
} as const

export function spriteStyle(id: string, frame = 0) {
  const asset = art.get(id)!
  const [x, y, w, h] = (asset.frameRects?.[frame] ?? asset.sourceRect) as [number, number, number, number]
  const sheet = manifest.images[asset.file as keyof typeof manifest.images]
  return {
    aspectRatio: w / h,
    backgroundImage: `url("${artUrl(asset.file)}")`,
    backgroundSize: `${sheet.width / w * 100}% ${sheet.height / h * 100}%`,
    backgroundPosition: `${sheet.width === w ? 0 : x / (sheet.width - w) * 100}% ${sheet.height === h ? 0 : y / (sheet.height - h) * 100}%`,
  }
}
