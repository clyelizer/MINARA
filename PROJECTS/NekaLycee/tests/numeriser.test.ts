import { describe, expect, it } from 'vitest'
import { cadreValide, dimensions, eclaircir, redresser, TOUT, tourner, trouverBords, type Coins, type Image } from '@/features/numeriser/traitement'
import { fabriquerPdf, nomFichier } from '@/features/numeriser/pdf'

const image = (width: number, height: number, f: (x: number, y: number) => number): Image => {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const v = f(x, y), i = (y * width + x) * 4; data[i] = data[i + 1] = data[i + 2] = v; data[i + 3] = 255 }
  return { data, width, height }
}
const Q: Coins = [[0.2, 0.15], [0.85, 0.1], [0.9, 0.9], [0.12, 0.82]]
const dedans = (c: Coins, x: number, y: number) => c.every((p, i) => { const q = c[(i + 1) % 4]; return (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]) >= 0 })
describe('bords', () => {
  it('trouve une feuille penchée sur une table sombre', () => {
    const c = trouverBords(image(200, 260, (x, y) => (dedans(Q, (x + 0.5) / 200, (y + 0.5) / 260) ? 215 : 60)))!
    c.forEach((p, i) => { expect(Math.abs(p[0] - Q[i][0])).toBeLessThan(0.02); expect(Math.abs(p[1] - Q[i][1])).toBeLessThan(0.02) })
  })
  it('ne propose rien sur une image unie, ni sur une petite tache claire', () => {
    expect(trouverBords(image(100, 100, () => 200))).toBeNull()
    expect(trouverBords(image(100, 100, (x, y) => (x < 20 && y < 20 ? 240 : 40)))).toBeNull()
  })
  it('refuse un cadre croisé', () => { expect(cadreValide(Q)).toBe(true); expect(cadreValide([Q[1], Q[0], Q[2], Q[3]])).toBe(false) })
})
describe('redressement', () => {
  it('rend l’image telle quelle avec le cadre entier', () => {
    const s = image(20, 30, (x, y) => x * 5 + y * 3), o = image(20, 30, () => 0); redresser(s, TOUT, o); expect([...o.data]).toEqual([...s.data])
  })
  it('remplit la sortie avec la feuille seule', () => {
    const s = image(400, 500, (x, y) => (dedans(Q, (x + 0.5) / 400, (y + 0.5) / 500) ? 220 : 10)), o = image(100, 130, () => 0); redresser(s, Q, o)
    let clairs = 0; for (let i = 0; i < o.data.length; i += 4) if (o.data[i] > 200) clairs++
    expect(clairs / (100 * 130)).toBeGreaterThan(0.98)
  })
  it('pivote d’un quart de tour vers la droite', () => {
    const s = image(20, 20, (x, y) => (x < 10 && y >= 10 ? 200 : 0)), o = image(20, 20, () => 0); redresser(s, tourner(TOUT, 1), o) // le bas gauche passe en haut à gauche
    expect(o.data[(5 * 20 + 5) * 4]).toBe(200); expect(o.data[(15 * 20 + 5) * 4]).toBe(0); expect(tourner(TOUT, 4)).toEqual(TOUT)
  })
  it('garde les proportions et la taille maximale', () => expect(dimensions(TOUT, 3000, 4000, 1754)).toEqual([1316, 1754]))
})
describe('éclaircissement', () => {
  it('blanchit un papier ombré et garde l’encre sombre', () => {
    const encre = (x: number, y: number) => y % 20 < 3 && x % 11 < 6
    const im = image(400, 400, (x, y) => (110 + x * 0.3) * (encre(x, y) ? 0.3 : 1)); eclaircir(im, 'gris')
    for (const x of [8, 206, 393]) { expect(im.data[(210 * 400 + x) * 4]).toBeGreaterThan(235); expect(im.data[(201 * 400 + (x - (x % 11) + 2)) * 4]).toBeLessThan(90) }
  })
})
describe('PDF', () => {
  it('écrit une table des positions exacte', async () => {
    const jpeg = new Uint8Array([255, 216, 1, 2, 255, 217]); const t = new TextDecoder('latin1').decode(await fabriquerPdf('Été (1)', [{ jpeg, largeur: 10, hauteur: 20 }, { jpeg, largeur: 20, hauteur: 10 }]).arrayBuffer())
    const debut = Number(t.match(/startxref\n(\d+)/)![1]); expect(t.slice(debut, debut + 4)).toBe('xref')
    const lignes = t.slice(debut).split('\n').slice(3, 12); expect(lignes).toHaveLength(9)
    lignes.forEach((l, i) => expect(t.slice(Number(l.slice(0, 10))).startsWith(`${i + 1} 0 obj`)).toBe(true))
    expect(t).toContain('/Count 2'); expect(t).toContain('<FEFF00c90074')
  })
  it('nettoie le nom du fichier', () => { expect(nomFichier('Maths : cours 1/2')).toBe('Maths cours 1 2.pdf'); expect(nomFichier('...')).toBe('document.pdf') })
})
