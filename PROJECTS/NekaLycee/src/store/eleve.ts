import { change, db, nouvelId, useLecture, type EvenementProgression, type Note } from './db'

/** État final par chapitre : le dernier événement l'emporte. Tous les événements sont conservés. */
export function chapitresTravailles(evts: EvenementProgression[]): Set<string> {
  const dernier = new Map<string, EvenementProgression>()
  for (const e of evts) { const d = dernier.get(e.chapitre); if (!d || e.le > d.le || (e.le === d.le && e.id > d.id)) dernier.set(e.chapitre, e) }
  return new Set([...dernier.values()].filter((e) => e.op === 'travaille').map((e) => e.chapitre))
}
export const useTravailles = () => useLecture('progression', async () => chapitresTravailles(await (await db()).getAll('progression')))
export async function marquer(chapitre: string, travaille: boolean) {
  const b = await db()
  const avant = await b.getAllFromIndex('progression', 'chapitre', chapitre)
  const le = Math.max(Date.now(), ...avant.map((e) => e.le + 1))
  await b.add('progression', { id: nouvelId(), chapitre, op: travaille ? 'travaille' : 'annule', le }); change('progression')
}
export const useFavoris = () => useLecture('favoris', async () => (await (await db()).getAll('favoris')).sort((a, b) => b.ajoute - a.ajoute))
export async function basculerFavori(ressource: string) {
  const b = await db()
  if (await b.get('favoris', ressource)) await b.delete('favoris', ressource)
  else await b.put('favoris', { ressource, ajoute: Date.now() })
  change('favoris')
}
export const useNotes = () => useLecture('notes', async () => (await (await db()).getAll('notes')).sort((a, b) => b.modifie - a.modifie))
export async function enregistrerNote(n: Omit<Note, 'modifie'>) {
  const b = await db()
  if (n.texte.trim()) await b.put('notes', { ...n, modifie: Date.now() }); else await b.delete('notes', n.id)
  change('notes')
}
export async function supprimerNote(id: string) { await (await db()).delete('notes', id); change('notes') }
