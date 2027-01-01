// D'un texte collé, d'un .md ou d'un .zip vers des documents prêts à enregistrer. Le texte n'est jamais réécrit : seules les adresses d'images changent.
import { decouper, morceaux, MOTEUR } from './decoupe'
import type { FichierZip } from './zip'
import { imagesDe } from '@/ui/lireMarkdown'

export interface MorceauDepot { stable?: string; libelle: string; titre?: string; numero: string; epreuve: number; markdown: string; corrige?: string; indice?: string }
export interface Depot { titre: string; annee?: number; indice?: string; consignes: string; exercices: MorceauDepot[]; methode: string; alertes: string[]; images: { nom: string; octets: Uint8Array<ArrayBuffer> }[]; manquantes: string[] }
const base = (c: string) => c.split('/').at(-1)!
const nomSur = (n: string) => base(n).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^[^a-zA-Z0-9]+/, '').slice(-100) || 'image'
const decode = (t: string) => { try { return decodeURIComponent(t) } catch { return t } }
const texte = (o: Uint8Array) => new TextDecoder().decode(o).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
/** Le titre du document : son premier titre markdown qui n'est pas un exercice, sinon le nom du fichier. */
export const titreDe = (md: string, nom = '') => /^#{1,3}\s+(?!\**\s*(?:exercice|probl[èe]me|partie|question)\b)(.{5,140})$/im.exec(md)?.[1].replace(/[*_#$]/g, '').trim() || base(nom).replace(/\.\w+$/, '').replace(/[_-]+/g, ' ').trim()

/** Accepte ![texte](chemin), ![texte](<chemin avec espaces>) et ![[image.png]] ; écrit toujours ![texte](images/nom). */
export function relierImages(md: string, dossier: string, fichiers: Map<string, FichierZip>) {
  const prises = new Map<string, { nom: string; octets: Uint8Array<ArrayBuffer> }>(), manquantes = new Set<string>()
  const trouver = (c: string) => {
    const chemins = [dossier ? `${dossier}/${c}` : c, c].map((x) => x.split('/').reduce<string[]>((r, y) => (y === '..' ? r.slice(0, -1) : y === '.' || !y ? r : [...r, y]), []).join('/'))
    for (const x of chemins) if (fichiers.has(x)) return fichiers.get(x)
    const memes = [...fichiers.values()].filter((f) => base(f.nom).toLowerCase() === base(c).toLowerCase())
    return memes.length === 1 ? memes[0] : undefined
  }
  const mettre = (alt: string, chemin: string) => {
    const c = decode(chemin.trim().replace(/^<|>$/g, '').replace(/\s+"[^"]*"$/, '')), f = /^(https?:|data:)/i.test(c) ? undefined : trouver(c)
    if (!f) { manquantes.add(base(c)); return `![${alt}](images/${nomSur(c)})` }
    let p = prises.get(f.nom)
    if (!p) { const pris = new Set([...prises.values()].map((x) => x.nom)), n = nomSur(f.nom); let nom = n; for (let i = 2; pris.has(nom); i++) nom = n.replace(/(\.\w+)?$/, `-${i}$1`); p = { nom, octets: f.octets }; prises.set(f.nom, p) }
    return `![${alt}](images/${p.nom})`
  }
  const t = md.replace(/!\[\[([^\]|]+)(?:\|[^\]]*)?\]\]|!\[([^\]]*)\]\((<[^>]+>|[^()\s]+(?:\([^()]*\)[^()\s]*)*(?:\s+"[^"]*")?)\)/g, (_, seul: string | undefined, a: string, c: string) => (seul ? mettre('Figure', seul) : mettre(a, c)))
  return { texte: t, images: [...prises.values()], manquantes: [...manquantes] }
}
export function depuisTexte(md: string, nom = '', dossier = '', fichiers = new Map<string, FichierZip>()): Depot {
  const l = relierImages(md.replace(/\r\n?/g, '\n'), dossier, fichiers), d = decouper(l.texte)
  return { titre: titreDe(md, nom), ...morceaux(d), methode: d.methode, alertes: d.alertes, images: l.images, manquantes: l.manquantes }
}
interface Paquet { version: number; document: { titre: string; annees?: number[]; matieres?: string[]; publiable?: boolean }; methode?: string; alertes?: string[]; entete?: string; exercices: { numero?: unknown; libelle?: string; epreuve?: number; markdown: string; matiere?: string; chapitre?: string }[] }
/** Un .zip : des paquets déjà découpés (exercices.json), ou un ou plusieurs .md avec leurs images. */
export function depuisZip(l: FichierZip[]): Depot[] {
  const images = new Map(l.filter((f) => /\.(png|jpe?g|webp|gif|bmp)$/i.test(f.nom)).map((f) => [f.nom, f])), dossierDe = (n: string) => n.split('/').slice(0, -1).join('/')
  const paquets = l.filter((f) => base(f.nom) === 'exercices.json')
  if (paquets.length) return paquets.map((f) => {
    let p: Paquet; try { p = JSON.parse(texte(f.octets)) as Paquet } catch { throw new Error(`${f.nom} n’est pas lisible.`) }
    if (p.version !== 1 || !p.document?.titre || !Array.isArray(p.exercices)) throw new Error(`${f.nom} : format de paquet inconnu.`)
    if (p.document.publiable === false) throw new Error(`« ${p.document.titre} » est marqué non publiable : il ne peut pas être ajouté.`)
    const dossier = dossierDe(f.nom), relier = (t: string) => { const r = relierImages(t, dossier, images); for (const i of r.images) prises.set(i.nom, i); r.manquantes.forEach((m) => manque.add(m)); return r.texte }, prises = new Map<string, Depot['images'][number]>(), manque = new Set<string>()
    const exercices = p.exercices.filter((e) => e.markdown?.trim()).map((e, i) => ({ libelle: e.libelle ?? '', numero: String(e.numero ?? i + 1), epreuve: e.epreuve ?? 1, markdown: relier(e.markdown), indice: [e.matiere, e.chapitre].filter(Boolean).join(' / ') })), consignes = relier(p.entete ?? '')
    return { titre: p.document.titre, annee: p.document.annees?.length === 1 ? p.document.annees[0] : undefined, indice: p.document.matieres?.join(', '), consignes: exercices.length ? consignes : '', exercices: exercices.length ? exercices : [{ libelle: 'Document entier', numero: '1', epreuve: 1, markdown: consignes }], methode: p.methode ?? '', alertes: p.alertes ?? [], images: [...prises.values()], manquantes: [...manque] }
  })
  const textes = l.filter((f) => /\.(md|markdown|txt)$/i.test(f.nom) && !/^(lisez-?moi|readme|licen[cs]e)\b/i.test(base(f.nom)))
  if (!textes.length) throw new Error('Aucun fichier .md dans cette archive.')
  return textes.map((f) => depuisTexte(texte(f.octets), f.nom, dossierDe(f.nom), images))
}
export { MOTEUR, imagesDe }

const base64 = (b: Blob) => new Promise<string>((ok, non) => { const r = new FileReader(); r.onload = () => ok((r.result as string).split(',')[1]); r.onerror = () => non(new Error('image illisible')); r.readAsDataURL(b) })
export interface ImagePrete { nom: string; base64: string; largeur: number; hauteur: number }
/** Chaque image est redessinée : taille raisonnable, format sûr, aucune donnée cachée (position, appareil). */
export async function preparerImage(nom: string, octets: BlobPart): Promise<ImagePrete> {
  const i = await createImageBitmap(new Blob([octets])).catch(() => { throw new Error(`L’image ${nom} n’est pas lisible.`) })
  try {
    if (i.width * i.height > 80e6) throw new Error(`L’image ${nom} est trop grande.`)
    const k = Math.min(1, 2000 / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(i.width * k)); c.height = Math.max(1, Math.round(i.height * k))
    const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height)
    const b = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/webp', 0.88)); if (!b || b.size > 5e6) throw new Error(`L’image ${nom} n’a pas pu être réduite sous 5 Mo.`)
    return { nom: nom.replace(/\.\w+$/, '') + (b.type === 'image/webp' ? '.webp' : '.png'), base64: await base64(b), largeur: c.width, hauteur: c.height }
  } finally { i.close() }
}
/** Prépare toutes les images d'un dépôt et remet leurs noms définitifs dans les textes. */
export async function preparerDepot(d: Depot): Promise<{ depot: Depot; images: ImagePrete[] }> {
  const noms = new Map<string, string>(), images: ImagePrete[] = [], pris = new Set<string>()
  for (const i of d.images) {
    const p = await preparerImage(i.nom, i.octets), r = p.nom.replace(/\.\w+$/, ''), e = p.nom.slice(r.length); let nom = p.nom
    for (let n = 2; pris.has(nom); n++) nom = `${r}-${n}${e}`
    pris.add(nom); noms.set(i.nom, nom); images.push({ ...p, nom })
  }
  const t = (x: string) => x.replace(/(!\[[^\]]*\]\(images\/)([^)\s]+)\)/g, (tout, a: string, n: string) => (noms.has(n) ? `${a}${noms.get(n)})` : tout))
  return { depot: { ...d, consignes: t(d.consignes), exercices: d.exercices.map((e) => ({ ...e, markdown: t(e.markdown) })) }, images }
}
