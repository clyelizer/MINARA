import { useEffect, useState, useSyncExternalStore } from 'react'
import { abonner, documentRef, oublierDocument, poserClasse, poserDocument, versionDocuments, type Document, type DocumentRef, type Exercice, type GenreDocument, type ImageDocument } from '@/data/documents'
import { db } from './db'
import { ADRESSE, CLE_PUBLIQUE, SERVEUR } from './serveur'

// Lecture publique des contenus. La liste d'une classe et les textes ouverts restent sur le téléphone ; les images, seulement si l'élève télécharge.
interface LigneExercice { id: string; title: string; chapter_keys: string[]; has_solution: boolean; part?: number; label?: string; markdown?: string; solution?: string; position: number; active?: boolean }
export interface LigneDocument {
  id: string; kind: GenreDocument; title: string; class_codes: string[]; subject_keys: string[]; chapter_keys: string[]; year: number | null; session: string | null; duration_minutes: number | null; coefficient: number | null; school: string | null
  origin: string | null; origin_url: string | null; aliases: string[]; solution_of: string | null; version: number; published_at: string | null; updated_at: string; instructions?: string
  exercises: LigneExercice[]; document_assets: { bytes: number; id?: string; name?: string; width?: number; height?: number; alt?: string }[]
}
const FICHE = 'id,kind,title,class_codes,subject_keys,chapter_keys,year,session,duration_minutes,coefficient,school,origin,origin_url,aliases,solution_of,version,published_at,updated_at'
const INDEX = `${FICHE},exercises(id,title,chapter_keys,has_solution,position),document_assets(bytes)`
export const COMPLET = `${FICHE},instructions,exercises(id,title,chapter_keys,has_solution,position,part,label,markdown,solution,active),document_assets(id,name,bytes,width,height,alt)`

export function versRef(l: LigneDocument): DocumentRef {
  const v = <T,>(x: T | null) => x ?? undefined
  return { id: l.id, genre: l.kind, titre: l.title, classes: l.class_codes, matieres: l.subject_keys, chapitres: l.chapter_keys, annee: v(l.year), session: v(l.session), minutes: v(l.duration_minutes), coefficient: v(l.coefficient), lycee: v(l.school), origine: v(l.origin),
    url: l.origin_url && /^https?:\/\//.test(l.origin_url) ? l.origin_url : undefined, anciens: l.aliases, corrigeDe: v(l.solution_of), version: l.version, publie: l.published_at ?? l.updated_at, octets: 3000 * l.exercises.length + l.document_assets.reduce((s, x) => s + x.bytes, 0),
    exercices: [...l.exercises].sort((a, b) => a.position - b.position).map((e) => ({ id: e.id, titre: e.title, chapitres: e.chapter_keys, corrige: e.has_solution })) }
}
export function versDocument(l: LigneDocument): Document {
  const exercices = l.exercises.filter((e) => e.active !== false).sort((a, b) => a.position - b.position)
  return { ...versRef({ ...l, exercises: exercices }), consignes: l.instructions ?? '', exercices: exercices.map((e): Exercice => ({ id: e.id, titre: e.title, chapitres: e.chapter_keys, corrige: e.has_solution, epreuve: e.part ?? 1, libelle: e.label ?? '', markdown: e.markdown ?? '', solution: e.solution ?? '' })),
    images: l.document_assets.map((a): ImageDocument => ({ id: a.id!, nom: a.name!, largeur: a.width!, hauteur: a.height!, description: a.alt ?? '' })) }
}
async function lire(q: Record<string, string>): Promise<LigneDocument[]> {
  const r = await fetch(`${ADRESSE}/rest/v1/documents?${new URLSearchParams(q)}`, { headers: { apikey: CLE_PUBLIQUE } })
  if (!r.ok) throw new Error(`base ${r.status}`)
  return r.json() as Promise<LigneDocument[]>
}

export type Phase = 'charge' | 'pret' | 'injoignable'
const phases = new Map<string, Phase>(), lus = new Map<string, number>(), suivis = new Set<() => void>()
let tour = 0
const phase = (c: string, p: Phase) => { phases.set(c, p); tour++; suivis.forEach((f) => f()) }
const DELAI = 5 * 60_000
/** Charge la liste d'une classe : la copie du téléphone d'abord, puis la base. */
export async function chargerClasse(classe: string) {
  if (!SERVEUR) return phase(classe, 'pret')
  if (Date.now() - (lus.get(classe) ?? 0) < DELAI) return
  lus.set(classe, Date.now())
  const cle = `docs:${classe}`, b = await db().catch(() => undefined)
  const garde = (await b?.get('divers', cle).catch(() => undefined)) as DocumentRef[] | undefined
  if (garde) { poserClasse(classe, garde); phase(classe, 'pret') } else phase(classe, 'charge')
  try {
    const l: DocumentRef[] = []
    for (let de = 0; ; de += 500) { // la base rend au plus 1 000 lignes par appel
      const p = await lire({ select: INDEX, status: 'eq.published', class_codes: `cs.{${classe}}`, order: 'year.desc.nullslast,title,id', limit: '500', offset: String(de) }); l.push(...p.map(versRef)); if (p.length < 500) break
    }
    poserClasse(classe, l); phase(classe, 'pret'); void b?.put('divers', l, cle).catch(() => {})
  } catch { lus.delete(classe); if (!garde) phase(classe, 'injoignable') }
}
const auRetour = () => { for (const c of phases.keys()) void chargerClasse(c) }
if (typeof window !== 'undefined') window.addEventListener('online', auRetour)

/** Suit les contenus d'une classe, et les charge au besoin. */
export function useContenus(classe: string | undefined): Phase {
  useSyncExternalStore(abonner, versionDocuments); useSyncExternalStore((f) => { suivis.add(f); return () => { suivis.delete(f) } }, () => tour)
  useEffect(() => { if (classe) void chargerClasse(classe) }, [classe])
  return (classe && phases.get(classe)) || 'charge'
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
const cleTexte = (id: string) => `doc:${id}`
/** Texte complet, par identifiant ou ancienne adresse. `undefined` : n'existe pas ou plus. Lève une erreur si rien n'est lisible hors connexion. */
export async function chargerDocument(id: string): Promise<Document | undefined> {
  const ref = documentRef(id), b = await db().catch(() => undefined), vrai = ref?.id ?? id
  const garde = ((await b?.get('divers', cleTexte(vrai)).catch(() => undefined)) ?? JSON.parse(((await b?.get('telechargements', vrai).catch(() => undefined))?.contenu as string) ?? 'null') ?? undefined) as Document | undefined
  if (garde?.exercices && ref && ref.version === garde.version && ref.publie === garde.publie) return garde
  if (!SERVEUR) return undefined
  let l: LigneDocument[]
  try { l = await lire({ select: COMPLET, status: 'eq.published', ...(UUID.test(vrai) ? { id: `eq.${vrai}` } : { aliases: `cs.{"${vrai.replace(/["\\{},]/g, '')}"}` }), limit: '1' }) } catch (e) { if (garde?.exercices) return garde; throw e }
  if (!l[0]) { oublierDocument(vrai); void b?.delete('divers', cleTexte(vrai)).catch(() => {}); return undefined }
  const d = versDocument(l[0]); poserDocument(versRef(l[0])); void b?.put('divers', d, cleTexte(d.id)).catch(() => {})
  return d
}
/** `undefined` : lecture en cours. `null` : document introuvable. `'erreur'` : pas de réseau et rien sur le téléphone. */
export function useDocument(id: string | undefined): Document | null | undefined | 'erreur' {
  const [d, set] = useState<Document | null | 'erreur' | undefined>()
  useEffect(() => {
    let vif = true; set(undefined)
    if (!id) { set(null); return }
    chargerDocument(id).then((x) => { if (vif) set(x ?? null) }, () => { if (vif) set('erreur') })
    return () => { vif = false }
  }, [id])
  return d
}

// ───── Images ─────
export const cleImage = (id: string) => `img:${id}`
/** `jeton` : session de l'équipe, pour voir l'image d'un brouillon. */
export async function lireImage(id: string, jeton?: string): Promise<Blob> {
  const garde = (await (await db()).get('divers', cleImage(id)).catch(() => undefined)) as Blob | undefined
  if (garde) return garde
  const r = await fetch(`${ADRESSE}/rest/v1/rpc/document_image?p_id=${id}`, { headers: { apikey: CLE_PUBLIQUE, ...(jeton && { Authorization: `Bearer ${jeton}` }) } })
  if (!r.ok) throw new Error(`image ${r.status}`)
  return r.blob()
}
const adresses = new Map<string, Promise<string>>()
export function adresseImage(id: string, jeton?: () => Promise<string | undefined>): Promise<string> {
  const deja = adresses.get(id)
  if (deja) { adresses.delete(id); adresses.set(id, deja); return deja }
  const p = Promise.resolve(jeton?.()).then((j) => lireImage(id, j)).then((b) => URL.createObjectURL(b)); adresses.set(id, p)
  p.catch(() => adresses.delete(id))
  if (adresses.size > 400) { const [k, v] = adresses.entries().next().value!; adresses.delete(k); void v.then((u) => URL.revokeObjectURL(u), () => {}) }
  return p
}
