import { change, db, useLecture, type Signalement } from '@/store/db'
import { Refus, etatInitial, traiterSignalement, verifierJournal, type Etat, type EtatSignalement } from './regles'

// Mode démonstration : tout reste dans ce navigateur. Le branchement Supabase remplacera ce seul fichier.
const CLE = 'equipe:etat', ACTEUR = 'equipe:acteur'
export const useEquipe = () => useLecture('divers', async () => {
  const b = await db()
  const etat = ((await b.get('divers', CLE)) as Etat | undefined) ?? etatInitial()
  const acteur = ((await b.get('divers', ACTEUR)) as string | undefined) ?? 'contrib'
  return { etat, moi: etat.personnes.find((p) => p.id === acteur) ?? etat.personnes[0] }
})
export async function choisirActeur(id: string) { await (await db()).put('divers', id, ACTEUR); change('divers') }

/** Lecture, règle et écriture dans une même transaction : deux onglets ne peuvent pas s'écraser. */
export async function executer(f: (e: Etat) => Etat) {
  const t = (await db()).transaction('divers', 'readwrite')
  const avant = ((await t.store.get(CLE)) as Etat | undefined) ?? etatInitial()
  let apres: Etat
  try { apres = f(avant); verifierJournal(avant.journal, apres.journal) } catch (x) { t.abort(); await t.done.catch(() => {}); throw x }
  await t.store.put(apres, CLE); await t.done; change('divers')
}
export const useSignalements = () => useLecture('signalements', async () => (await (await db()).getAll('signalements')).sort((a, b) => a.le - b.le))
export async function decider(qui: string, reference: string, vers: EtatSignalement, reponse: string) {
  const t = (await db()).transaction(['divers', 'signalements'], 'readwrite')
  const divers = t.objectStore('divers'), table = t.objectStore('signalements')
  const avant = ((await divers.get(CLE)) as Etat | undefined) ?? etatInitial()
  const s: Signalement | undefined = await table.get(reference)
  try {
    if (!s) throw new Refus('Signalement introuvable.')
    const { etat, decision } = traiterSignalement(avant, qui, s, vers, reponse, Date.now())
    await table.put({ ...s, etat: vers, ...(decision ? { decision } : {}) }); await divers.put(etat, CLE)
  } catch (x) { t.abort(); await t.done.catch(() => {}); throw x }
  await t.done; change('signalements'); change('divers')
}
