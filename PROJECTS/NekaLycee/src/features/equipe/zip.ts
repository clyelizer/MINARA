// Lecture d'un .zip dans le navigateur, sans dépendance : table des fichiers, puis décompression fichier par fichier.
export interface FichierZip { nom: string; octets: Uint8Array<ArrayBuffer> }
export const LIMITES = { fichiers: 3000, total: 150e6, fichier: 40e6 }
const erreur = (m: string): never => { throw new Error(m) }

async function degonfler(b: Uint8Array<ArrayBuffer>, attendu: number): Promise<Uint8Array<ArrayBuffer>> {
  const s = new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), r = new Uint8Array(attendu); let n = 0
  for (;;) { // la taille annoncée est vérifiée au fil de l'eau : un fichier piégé ne remplit pas la mémoire
    const { done, value } = await s.read(); if (done) break
    if (n + value.length > attendu) { void s.cancel(); erreur('Archive abîmée : un fichier dépasse la taille annoncée.') }
    r.set(value, n); n += value.length
  }
  return n === attendu ? r : erreur('Archive abîmée : un fichier est incomplet.')
}
export async function lireZip(f: Blob): Promise<FichierZip[]> {
  if (f.size > LIMITES.total) erreur('L’archive dépasse 150 Mo.')
  const o = new Uint8Array(await f.arrayBuffer()), v = new DataView(o.buffer)
  let fin = o.length - 22; while (fin >= 0 && v.getUint32(fin, true) !== 0x06054b50) fin--
  if (fin < 0) erreur('Ce fichier n’est pas une archive .zip lisible.')
  const nb = v.getUint16(fin + 10, true); let p = v.getUint32(fin + 16, true)
  if (nb === 0xffff || p === 0xffffffff) erreur('Archive trop grande.')
  if (nb > LIMITES.fichiers) erreur(`L’archive contient plus de ${LIMITES.fichiers} fichiers.`)
  const r: FichierZip[] = []; let total = 0
  for (let i = 0; i < nb; i++) {
    if (p + 46 > o.length || v.getUint32(p, true) !== 0x02014b50) erreur('Archive abîmée.')
    const drapeau = v.getUint16(p + 8, true), methode = v.getUint16(p + 10, true), petit = v.getUint32(p + 20, true), grand = v.getUint32(p + 24, true), ln = v.getUint16(p + 28, true), lieu = v.getUint32(p + 42, true)
    const brut = o.subarray(p + 46, p + 46 + ln); let nom = new TextDecoder().decode(brut).replace(/\\/g, '/')
    p += 46 + ln + v.getUint16(p + 30, true) + v.getUint16(p + 32, true)
    if (nom.endsWith('/') || /(^|\/)(__MACOSX|\.)/.test(nom)) continue
    nom = nom.split('/').filter((x) => x && x !== '..').join('/')
    if (!/\.(md|markdown|txt|json|png|jpe?g|webp|gif|bmp)$/i.test(nom)) continue
    if (drapeau & 1) erreur('Cette archive est protégée par un mot de passe.')
    if (methode !== 0 && methode !== 8) erreur(`Compression non prise en charge pour ${nom}.`)
    if (grand > LIMITES.fichier || (total += grand) > LIMITES.total) erreur('Le contenu de l’archive dépasse 150 Mo.')
    if (lieu + 30 > o.length || v.getUint32(lieu, true) !== 0x04034b50) erreur('Archive abîmée.')
    const debut = lieu + 30 + v.getUint16(lieu + 26, true) + v.getUint16(lieu + 28, true), b = o.slice(debut, debut + petit)
    r.push({ nom, octets: methode === 8 ? await degonfler(b, grand) : b })
  }
  return r
}
