import { change, db, nouvelId, useLecture, type Tentative } from '@/store/db'
import { echeanceDe, ecoule } from './chrono'

export type Modifs = Record<string, string>
/** « Répondu sur ma feuille » est rangé à côté de la réponse saisie. */
export const cleFeuille = (q: string) => `${q}:feuille`
export const aRepondu = (r: Modifs, q: string) => !!r[q]?.trim() || !!r[cleFeuille(q)]

// Copie de secours synchrone : une écriture IndexedDB peut être coupée quand la page se ferme.
const CLE = 'nekalycee.examen.'
export function ecrireSecours(id: string, modifs: Modifs, position: number) {
  try { localStorage.setItem(CLE + id, JSON.stringify({ modifs, position })) } catch { /* stockage plein : IndexedDB reste la référence */ }
}
function lireSecours(id: string): { modifs: Modifs; position: number } | undefined {
  try { return JSON.parse(localStorage.getItem(CLE + id) ?? 'null') ?? undefined } catch { return undefined }
}
function effacerSecours(id: string) { try { localStorage.removeItem(CLE + id) } catch { /* sans effet */ } }

/** Une seule tentative ouverte par sujet : recommencer reprend celle qui existe. */
export async function commencer(examen: string, classe: string, minutes?: number, maintenant = Date.now()): Promise<Tentative> {
  const tx = (await db()).transaction('tentatives', 'readwrite')
  const ouverte = (await tx.store.index('examen').getAll(examen)).find((t) => !t.fin)
  const t: Tentative = ouverte ?? { id: nouvelId(), examen, classe, mode: minutes ? 'chrono' : 'entrainement', debut: maintenant, echeance: minutes ? echeanceDe(maintenant, minutes) : undefined, reponses: {}, position: 0 }
  if (!ouverte) await tx.store.add(t)
  await tx.done
  if (!ouverte) change('tentatives')
  return t
}

async function modifier(id: string, f: (t: Tentative) => Tentative | null): Promise<Tentative | undefined> {
  const tx = (await db()).transaction('tentatives', 'readwrite')
  const t = await tx.store.get(id)
  const n = t && f(t)
  if (n) await tx.store.put(n)
  await tx.done
  if (n) change('tentatives')
  return n ?? t
}
/** Fusionne seulement les réponses modifiées. Une copie rendue ne change plus. */
export const enregistrer = (id: string, modifs: Modifs, position: number) =>
  modifier(id, (t) => (t.fin ? null : { ...t, reponses: { ...t.reponses, ...modifs }, position }))

/** Remise unique : un second appel renvoie la copie déjà rendue. Au chronomètre, la fin ne dépasse jamais l'échéance. */
export async function rendre(id: string, modifs: Modifs = {}, maintenant = Date.now()) {
  const t = await modifier(id, (t) => (t.fin ? null : { ...t, reponses: { ...t.reponses, ...modifs }, fin: Math.min(maintenant, t.echeance ?? maintenant) }))
  effacerSecours(id)
  return t
}
/** Ouvre la tentative en cours, récupère la copie de secours et rend la copie si le temps est passé. */
export async function reprendre(examen: string, maintenant = Date.now()): Promise<Tentative | undefined> {
  const t = (await (await db()).getAllFromIndex('tentatives', 'examen', examen)).find((x) => !x.fin)
  if (!t) return undefined
  const s = lireSecours(t.id)
  if (ecoule(t.echeance, maintenant)) return rendre(t.id, s?.modifs, maintenant)
  if (!s) return t
  const n = await enregistrer(t.id, s.modifs, s.position)
  effacerSecours(t.id)
  return n
}
export { effacerSecours }

export const evaluer = (id: string, question: string, v: 'acquis' | 'a_revoir') =>
  modifier(id, (t) => (t.fin ? { ...t, autoevaluation: { ...t.autoevaluation, [question]: v } } : null))

export const useTentatives = () => useLecture('tentatives', async () => (await (await db()).getAll('tentatives')).sort((a, b) => (b.fin ?? b.debut) - (a.fin ?? a.debut)))
export const useTentative = (id: string | undefined) => useLecture('tentatives', async () => (id ? ((await (await db()).get('tentatives', id)) ?? null) : null), [id])
