import { dimensions, eclaircir, redresser, TOUT, tourner, trouverBords, type Coins, type Image, type Mode } from './traitement'
const SOURCE_MAX = 2200, PAGE_MAX = 1754, POIDS_MAX = 480_000 // dix pages tiennent dans 5 Mo
const souffler = () => new Promise((r) => setTimeout(r))
const toile = (l: number, h: number) => { const c = document.createElement('canvas'); c.width = l; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); if (!x) throw new Error('toile'); return { c, x } }
const enJpeg = (c: HTMLCanvasElement, q: number) => new Promise<Blob>((ok, non) => c.toBlob((b) => (b ? ok(b) : non(new Error('jpeg'))), 'image/jpeg', q))
async function ouvrir(b: Blob): Promise<{ im: CanvasImageSource; l: number; h: number; fermer: () => void }> {
  const url = URL.createObjectURL(b); const im = new Image()
  try { im.src = url; await im.decode(); return { im, l: im.naturalWidth, h: im.naturalHeight, fermer: () => URL.revokeObjectURL(url) } } catch (e) { URL.revokeObjectURL(url); throw e }
}
/** Réduit la photo. L'image est redessinée : position GPS et modèle du téléphone ne sont pas gardés. */
export async function preparer(fichier: Blob) {
  const { im, l, h, fermer } = await ouvrir(fichier)
  try {
    const e = Math.min(1, SOURCE_MAX / Math.max(l, h)); const { c, x } = toile(Math.round(l * e), Math.round(h * e))
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height)
    return { source: await enJpeg(c, 0.86), coins: chercher(c) }
  } finally { fermer() }
}
function chercher(im: HTMLCanvasElement): Coins {
  const e = 320 / Math.max(im.width, im.height); const { c, x } = toile(Math.max(1, Math.round(im.width * e)), Math.max(1, Math.round(im.height * e)))
  x.drawImage(im, 0, 0, c.width, c.height)
  return trouverBords(x.getImageData(0, 0, c.width, c.height)) ?? TOUT
}
export async function rendre(source: Blob, coins: Coins, rotation: number, mode: Mode) {
  const { im, l, h, fermer } = await ouvrir(source); const e = toile(l, h)
  try { e.x.drawImage(im, 0, 0) } finally { fermer() }
  const src = e.x.getImageData(0, 0, l, h) as Image; const tour = tourner(coins, rotation)
  const [L, H] = dimensions(tour, l, h, PAGE_MAX); const s = toile(L, H); const sortie = s.x.createImageData(L, H)
  for (let y = 0; y < H; y += 160) { redresser(src, tour, sortie, y, Math.min(H, y + 160)); await souffler() }
  eclaircir(sortie, mode); s.x.putImageData(sortie, 0, 0)
  let rendu = await enJpeg(s.c, 0.8)
  for (const q of [0.68, 0.55, 0.42, 0.3]) { if (rendu.size <= POIDS_MAX) break; rendu = await enJpeg(s.c, q) }
  return { rendu, largeur: L, hauteur: H }
}
