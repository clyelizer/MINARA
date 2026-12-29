/** Calculs d'image purs, sans navigateur : bords, perspective, éclaircissement. */
export interface Image { data: Uint8ClampedArray; width: number; height: number }
export type Point = [number, number]
/** Haut gauche, haut droit, bas droit, bas gauche ; coordonnées de 0 à 1. */
export type Coins = [Point, Point, Point, Point]
export type Mode = 'document' | 'gris' | 'photo'
export const TOUT: Coins = [[0, 0], [1, 0], [1, 1], [0, 1]]

const vecteur = (a: Point, b: Point, c: Point) => (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])
/** Un cadre croisé ou plié ne peut pas être redressé. */
export const cadreValide = (c: Coins) => c.every((_, i) => vecteur(c[i], c[(i + 1) % 4], c[(i + 2) % 4]) > 0.002)
export const aire = (c: Coins) => Math.abs(c.reduce((s, p, i) => { const q = c[(i + 1) % 4]; return s + p[0] * q[1] - q[0] * p[1] }, 0)) / 2
/** Un quart de tour vers la droite : le coin bas gauche devient le coin haut gauche. */
export const tourner = (c: Coins, quarts: number) => c.map((_, i) => c[(i - quarts + 8) % 4]) as Coins

export function dimensions(c: Coins, l: number, h: number, max: number): [number, number] {
  const d = (a: Point, b: Point) => Math.hypot((a[0] - b[0]) * l, (a[1] - b[1]) * h)
  const L = Math.max(d(c[0], c[1]), d(c[3], c[2])); const H = Math.max(d(c[0], c[3]), d(c[1], c[2]))
  const e = Math.min(1, max / Math.max(L, H))
  return [Math.max(1, Math.round(L * e)), Math.max(1, Math.round(H * e))]
}

/** Matrice qui envoie le carré unité sur les quatre points (perspective). */
export function perspective([p0, p1, p2, p3]: Coins) {
  const dx1 = p1[0] - p2[0], dx2 = p3[0] - p2[0], sx = p0[0] - p1[0] + p2[0] - p3[0]
  const dy1 = p1[1] - p2[1], dy2 = p3[1] - p2[1], sy = p0[1] - p1[1] + p2[1] - p3[1]
  const den = dx1 * dy2 - dx2 * dy1
  const g = (sx * dy2 - dx2 * sy) / den, h = (dx1 * sy - sx * dy1) / den
  return [p1[0] - p0[0] + g * p1[0], p3[0] - p0[0] + h * p3[0], p0[0], p1[1] - p0[1] + g * p1[1], p3[1] - p0[1] + h * p3[1], p0[1], g, h]
}

/** Remplit les lignes `de` à `a` de la sortie : le découpage laisse l'écran répondre. */
export function redresser(src: Image, coins: Coins, sortie: Image, de = 0, a = sortie.height) {
  const [m0, m1, m2, m3, m4, m5, m6, m7] = perspective(coins)
  const { data: s, width: L, height: H } = src; const { data: o, width: l, height: h } = sortie
  for (let y = de; y < a; y++) for (let x = 0; x < l; x++) {
    const u = (x + 0.5) / l, v = (y + 0.5) / h, w = m6 * u + m7 * v + 1
    const X = Math.min(L - 1, Math.max(0, ((m0 * u + m1 * v + m2) / w) * L - 0.5)), Y = Math.min(H - 1, Math.max(0, ((m3 * u + m4 * v + m5) / w) * H - 0.5))
    const x0 = X | 0, y0 = Y | 0, fx = X - x0, fy = Y - y0
    const i = (y0 * L + x0) * 4, j = x0 < L - 1 ? 4 : 0, k = y0 < H - 1 ? L * 4 : 0, n = (y * l + x) * 4
    for (let c = 0; c < 3; c++) o[n + c] = (s[i + c] * (1 - fx) + s[i + j + c] * fx) * (1 - fy) + (s[i + k + c] * (1 - fx) + s[i + k + j + c] * fx) * fy
    o[n + 3] = 255
  }
}

/** Blanchit le papier et efface les ombres : chaque point est comparé à la clarté du papier autour de lui. */
export function eclaircir(im: Image, mode: Mode) {
  if (mode === 'photo') return
  const { data: d, width: l, height: h } = im
  const pas = Math.max(12, Math.round(Math.max(l, h) / 40)); const gl = Math.ceil(l / pas), gh = Math.ceil(h / pas)
  let fond = new Float32Array(gl * gh * 3)
  const histo = new Uint32Array(256)
  for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gl; gx++) for (let c = 0; c < 3; c++) {
    histo.fill(0); let n = 0
    for (let y = gy * pas; y < Math.min(h, (gy + 1) * pas); y += 2) for (let x = gx * pas; x < Math.min(l, (gx + 1) * pas); x += 2) { histo[d[(y * l + x) * 4 + c]]++; n++ }
    let v = 255, reste = n * 0.15
    while (v > 0 && (reste -= histo[v]) > 0) v--
    fond[(gy * gl + gx) * 3 + c] = v
  }
  // Une figure sombre ne doit pas passer pour du papier : on prend le voisin le plus clair, puis on adoucit.
  const voisins = (f: (v: number[]) => number) => {
    const r = new Float32Array(fond.length)
    for (let y = 0; y < gh; y++) for (let x = 0; x < gl; x++) for (let c = 0; c < 3; c++) {
      const v: number[] = []
      for (let j = Math.max(0, y - 1); j <= Math.min(gh - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(gl - 1, x + 1); i++) v.push(fond[(j * gl + i) * 3 + c])
      r[(y * gl + x) * 3 + c] = f(v)
    }
    fond = r
  }
  voisins((v) => Math.max(...v)); voisins((v) => v.reduce((a, b) => a + b, 0) / v.length)
  const t = new Float32Array(3)
  for (let y = 0; y < h; y++) {
    const Y = Math.min(gh - 1, Math.max(0, (y + 0.5) / pas - 0.5)), y0 = Y | 0, y1 = Math.min(gh - 1, y0 + 1), fy = Y - y0
    for (let x = 0; x < l; x++) {
      const X = Math.min(gl - 1, Math.max(0, (x + 0.5) / pas - 0.5)), x0 = X | 0, x1 = Math.min(gl - 1, x0 + 1), fx = X - x0, n = (y * l + x) * 4
      for (let c = 0; c < 3; c++) {
        const b = (fond[(y0 * gl + x0) * 3 + c] * (1 - fx) + fond[(y0 * gl + x1) * 3 + c] * fx) * (1 - fy) + (fond[(y1 * gl + x0) * 3 + c] * (1 - fx) + fond[(y1 * gl + x1) * 3 + c] * fx) * fy
        t[c] = ((d[n + c] / Math.max(40, b)) * 255 - 50) * (255 / 180) // 50 devient noir, 230 devient blanc
      }
      if (mode === 'gris') t[0] = t[1] = t[2] = 0.3 * t[0] + 0.59 * t[1] + 0.11 * t[2]
      d[n] = t[0]; d[n + 1] = t[1]; d[n + 2] = t[2]
    }
  }
}

/** Cherche une feuille claire sur un fond plus sombre. `null` si rien de net : l'élève place les coins lui-même. */
export function trouverBords({ data: d, width: l, height: h }: Image): Coins | null {
  const n = l * h, g = new Uint8Array(n), histo = new Uint32Array(256)
  for (let i = 0; i < n; i++) histo[(g[i] = (d[i * 4] * 77 + d[i * 4 + 1] * 151 + d[i * 4 + 2] * 28) >> 8)]++
  let total = 0; for (let v = 0; v < 256; v++) total += v * histo[v]
  let nb = 0, som = 0, mieux = 0, seuil = 0, ecart = 0
  for (let v = 0; v < 255; v++) {
    nb += histo[v]; som += v * histo[v]
    if (!nb || nb === n) continue
    const a = som / nb, b = (total - som) / (n - nb), e = nb * (n - nb) * (b - a) ** 2
    if (e > mieux) { mieux = e; seuil = v; ecart = b - a }
  }
  if (ecart < 35) return null
  const vu = new Uint8Array(n), file = new Int32Array(n)
  let grand = 0, coins: Coins | null = null
  for (let s = 0; s < n; s++) {
    if (vu[s] || g[s] <= seuil) continue
    let q = 0, fin = 1; file[0] = s; vu[s] = 1
    const ext = [Infinity, -Infinity, -Infinity, Infinity]; const pts: Coins = [[0, 0], [0, 0], [0, 0], [0, 0]]
    while (q < fin) {
      const i = file[q++], x = i % l, y = (i / l) | 0
      if (x + y < ext[0]) { ext[0] = x + y; pts[0] = [x, y] }
      if (x - y > ext[1]) { ext[1] = x - y; pts[1] = [x + 1, y] }
      if (x + y > ext[2]) { ext[2] = x + y; pts[2] = [x + 1, y + 1] }
      if (x - y < ext[3]) { ext[3] = x - y; pts[3] = [x, y + 1] }
      for (const [j, ok] of [[i - 1, x > 0], [i + 1, x < l - 1], [i - l, y > 0], [i + l, y < h - 1]] as const) if (ok && !vu[j] && g[j] > seuil) { vu[j] = 1; file[fin++] = j }
    }
    if (fin > grand) { grand = fin; coins = pts.map(([x, y]) => [x / l, y / h]) as Coins }
  }
  if (!coins || !cadreValide(coins)) return null
  const a = aire(coins), plein = grand / n / a
  return a > 0.2 && plein > 0.75 && plein < 1.15 ? coins : null
}
