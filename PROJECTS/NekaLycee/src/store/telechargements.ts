import { ressource, type Ressource } from '@/data'
import { chargerFiche, FICHES } from '@/data/fiches'
import { change, db, useLecture, type Telechargement } from './db'

export const useTelechargements = () => useLecture('telechargements', async () => (await (await db()).getAll('telechargements')).sort((a, b) => b.le - a.le))
export const telechargeable = (r: Ressource) => Boolean(r.interne)
export const poidsDe = (r: Ressource) => r.octets ?? new Blob([JSON.stringify(FICHES.find((f) => f.id === r.interne))]).size
export const octets = (n: number) => (n < 1048576 ? `${Math.max(1, Math.round(n / 1024))} ko` : `${(n / 1048576).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo`)

export async function telecharger(ids: string[], classe: string) {
  const b = await db()
  for (const id of ids) {
    const r = ressource(id)
    if (!r || !telechargeable(r)) continue
    const fiche = await chargerFiche(r.interne)
    if (!fiche) throw new Error(`Fiche introuvable : ${r.interne}`)
    const contenu = JSON.stringify(fiche)
    const t: Telechargement = { ressource: id, classe, octets: new Blob([contenu]).size, le: Date.now(), contenu }
    await b.put('telechargements', t)
  }
  change('telechargements')
  // Demandé après le premier téléchargement, jamais à l'ouverture.
  await navigator.storage?.persist?.().catch(() => false)
}
export async function retirer(id: string) { await (await db()).delete('telechargements', id); change('telechargements') }
