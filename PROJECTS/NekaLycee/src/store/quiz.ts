import { change, db, useLecture } from './db'

export interface SuiviQuiz { le: number; bons: number; total: number; palier: number; prochaine: number }
/** Délais entre deux révisions, en jours. */
export const PALIERS = [1, 3, 7, 21, 60]
export const REUSSITE = 0.8
/** Le jour compte, pas l'heure : une révision du soir est proposée dès le matin prévu. */
export const debutDuJour = (ms: number) => new Date(ms).setHours(0, 0, 0, 0)
export function planifier(avant: SuiviQuiz | undefined, bons: number, total: number, maintenant: number): SuiviQuiz {
  // Refaire un quiz avant la date prévue ne fait pas avancer le palier.
  const enAvance = avant && maintenant < avant.prochaine
  const reussi = total > 0 && bons / total >= REUSSITE
  const palier = !reussi ? 0 : !avant ? 1 : enAvance ? avant.palier : Math.min(avant.palier + 1, PALIERS.length - 1)
  const d = new Date(debutDuJour(maintenant)); d.setDate(d.getDate() + PALIERS[palier])
  return { le: maintenant, bons, total, palier, prochaine: enAvance && reussi ? avant.prochaine : d.getTime() }
}
const CLE = 'quiz:'
export const useSuivis = () => useLecture('divers', async () => {
  const b = await db(); const plage = IDBKeyRange.bound(CLE, `${CLE}\uffff`)
  const [cles, valeurs] = await Promise.all([b.getAllKeys('divers', plage), b.getAll('divers', plage)])
  return new Map(cles.map((k, i) => [k.slice(CLE.length), valeurs[i] as SuiviQuiz]))
})
export async function noter(id: string, bons: number, total: number) {
  const b = await db()
  const s = planifier((await b.get('divers', CLE + id)) as SuiviQuiz | undefined, bons, total, Date.now())
  await b.put('divers', s, CLE + id); change('divers')
  return s
}
