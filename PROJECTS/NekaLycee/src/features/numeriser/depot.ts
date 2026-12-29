import { change, db, nouvelId, useLecture, type DocumentScanne, type PageScannee } from '@/store/db'
import { preparer, rendre } from './image'
import { fabriquerPdf } from './pdf'
import type { Coins, Mode } from './traitement'

export const useDocuments = () => useLecture('documents', async () => {
  const b = await db(); const docs = await b.getAll('documents')
  return (await Promise.all(docs.map(async (d) => ({ ...d, octets: (await b.getAllFromIndex('pages', 'document', d.id)).reduce((s, p) => s + p.rendu.size, 0) })))).sort((x, y) => y.modifie - x.modifie)
})
export const useDocument = (id: string) => useLecture('documents', async () => {
  const b = await db(); const doc = await b.get('documents', id)
  if (!doc) return null
  const toutes = new Map((await b.getAllFromIndex('pages', 'document', id)).map((p) => [p.id, p]))
  return { doc, pages: doc.pages.flatMap((p) => toutes.get(p) ?? []) }
}, [id])

/** Lit puis écrit dans une même transaction : deux ajouts rapprochés ne s'effacent pas. */
async function modifier(id: string, f: (d: DocumentScanne) => void, page?: PageScannee, oter?: string) {
  const t = (await db()).transaction(['documents', 'pages'], 'readwrite'); const d = await t.objectStore('documents').get(id)
  if (!d) { await t.done; return }
  f(d); d.modifie = Date.now()
  void t.objectStore('documents').put(d); if (page) void t.objectStore('pages').put(page); if (oter) void t.objectStore('pages').delete(oter)
  await t.done; change('documents')
}
export async function creer(classe: string, matiere?: string) {
  const le = Date.now(); const id = nouvelId()
  const titre = `Document du ${new Date(le).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`
  await (await db()).put('documents', { id, titre, classe, matiere, cree: le, modifie: le, pages: [] }); change('documents')
  return id
}
export async function ajouter(document: string, fichier: Blob) {
  const { source, coins } = await preparer(fichier); const r = await rendre(source, coins, 0, 'document'); const id = nouvelId()
  await modifier(document, (d) => { d.pages.push(id) }, { id, document, source, coins, rotation: 0, mode: 'document', ...r })
  void navigator.storage?.persist?.().catch(() => false)
  return id
}
export async function retoucher(p: PageScannee, coins: Coins, rotation: number, mode: Mode) {
  const r = await rendre(p.source, coins, rotation, mode)
  await modifier(p.document, () => {}, { ...p, coins, rotation, mode, ...r })
}
export const renommer = (id: string, titre: string) => modifier(id, (d) => { d.titre = titre })
export const classer = (id: string, matiere: string) => modifier(id, (d) => { d.matiere = matiere || undefined })
export const deplacer = (id: string, page: string, sens: 1 | -1) => modifier(id, (d) => {
  const i = d.pages.indexOf(page), j = i + sens
  if (i >= 0 && j >= 0 && j < d.pages.length) [d.pages[i], d.pages[j]] = [d.pages[j], d.pages[i]]
})
export const supprimerPage = (id: string, page: string) => modifier(id, (d) => { d.pages = d.pages.filter((p) => p !== page) }, undefined, page)
export async function supprimer(id: string) {
  const t = (await db()).transaction(['documents', 'pages'], 'readwrite')
  for (const k of await t.objectStore('pages').index('document').getAllKeys(id)) void t.objectStore('pages').delete(k)
  void t.objectStore('documents').delete(id); await t.done; change('documents')
}
export const enPdf = async (titre: string, pages: PageScannee[]) => fabriquerPdf(titre, await Promise.all(pages.map(async (p) => ({ jpeg: new Uint8Array(await p.rendu.arrayBuffer()), largeur: p.largeur, hauteur: p.hauteur }))))
export const messageErreur = (e: unknown) => ((e as Error)?.name === 'QuotaExceededError' ? 'Il n’y a plus assez de place sur ce téléphone. Supprime un document ou un téléchargement, puis réessaie.' : 'Cette image n’a pas pu être lue. Essaie avec une photo JPEG ou PNG.')
