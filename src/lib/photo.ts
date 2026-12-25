import { ApiError } from '../api/types'

export type Prepared = { blob: Blob; w: number; h: number; dhash: bigint }

export const extOf = (b: Blob) => (b.type === 'application/pdf' ? 'pdf' : 'jpg')

/**
 * Снимката се смалява и се прерисува в браузъра. Така отпадат скритите данни в нея
 * (GPS координатите на апартамента), а файлът става десет пъти по-малък.
 */
export async function prepare(file: File, max = 1600): Promise<Prepared> {
  let bmp: ImageBitmap
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }) } catch { throw new ApiError('file') }
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const w = Math.max(1, Math.round(bmp.width * k))
  const h = Math.max(1, Math.round(bmp.height * k))
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); ctx.drawImage(bmp, 0, 0, w, h)
  const s = document.createElement('canvas'); s.width = 9; s.height = 8
  const g = s.getContext('2d', { willReadFrequently: true })!
  g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, 9, 8)
  const px = g.getImageData(0, 0, 9, 8).data
  bmp.close()
  // jpeg, а не webp: така снимката излиза и при споделяне във Viber и Facebook, а Safari не прави webp
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.82))
  if (!blob) throw new ApiError('file')
  return { blob, w, h, dhash: dhash(px) }
}

/** 64-битов отпечатък: всеки бит казва дали пикселът вдясно е по-светъл. Познава снимката и след смаляване. */
export function dhash(px: ArrayLike<number>): bigint {
  let v = 0n
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const at = (i: number) => { const p = (y * 9 + i) * 4; return px[p]! * 0.299 + px[p + 1]! * 0.587 + px[p + 2]! * 0.114 }
    v = (v << 1n) | (at(x) < at(x + 1) ? 1n : 0n)
  }
  return BigInt.asIntN(64, v)
}
