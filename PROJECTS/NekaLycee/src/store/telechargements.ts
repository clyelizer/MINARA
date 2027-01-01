import { ressource, type Ressource } from '@/data'
import { chargerDocument, cleImage, lireImage } from './contenus'
import type { Document } from '@/data/documents'
import { change, db, useLecture, type Telechargement } from './db'

export const useTelechargements = () => useLecture('telechargements', async () => (await (await db()).getAll('telechargements')).sort((a, b) => b.le - a.le))
export const telechargeable = (r: Ressource) => Boolean(r.interne)
export const poidsDe = (r: Ressource) => r.octets ?? 0
export const octets = (n: number) => (n < 1048576 ? `${Math.max(1, Math.round(n / 1024))} ko` : `${(n / 1048576).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo`)

export async function telecharger(ids: string[], classe: string) {
  const b = await db()
  for (const id of ids) {
    const r = ressource(id)
    if (!r || !telechargeable(r)) continue
    const doc = await chargerDocument(id)
    if (!doc) throw new Error(`Document introuvable : ${id}`)
    let poids = 0; const file = [...doc.images]
    // Quatre images à la fois : un téléphone sur un réseau lent n'en supporte pas davantage.
    await Promise.all(Array.from({ length: 4 }, async () => { for (let i; (i = file.shift());) { const x = await lireImage(i.id); poids += x.size; await b.put('divers', x, cleImage(i.id)) } }))
    const contenu = JSON.stringify(doc)
    const t: Telechargement = { ressource: doc.id, classe, octets: new Blob([contenu]).size + poids, le: Date.now(), contenu }
    await b.put('telechargements', t)
  }
  change('telechargements')
  // Demandé après le premier téléchargement, jamais à l'ouverture.
  await navigator.storage?.persist?.().catch(() => false)
}
export async function retirer(id: string) {
  const b = await db(), t = await b.get('telechargements', id)
  const images = (() => { try { return (JSON.parse(t?.contenu as string) as Document).images ?? [] } catch { return [] } })()
  await Promise.all(images.map((i) => b.delete('divers', cleImage(i.id)))); await b.delete('telechargements', id); change('telechargements')
}
