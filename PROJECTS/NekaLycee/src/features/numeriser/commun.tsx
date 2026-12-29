import { useEffect, useRef, useState } from 'react'
import { Icone } from '@/ui'
import { ajouter, messageErreur } from './depot'
export function useUrl(b?: Blob) {
  const [u, set] = useState<string>()
  useEffect(() => { if (!b) return; const x = URL.createObjectURL(b); set(x); return () => URL.revokeObjectURL(x) }, [b])
  return u
}
/** L'appareil photo du téléphone, puis le traitement page après page. `cible` renvoie le document, créé au besoin. */
export function useAjout(cible: () => Promise<string>, fini: (document: string, pages: string[]) => void) {
  const [etat, set] = useState<{ fait: number; sur: number } | null>(null)
  const [erreur, setErreur] = useState('')
  const recevoir = async (l: FileList | null) => {
    const f = [...(l ?? [])]
    if (!f.length) return
    setErreur(''); set({ fait: 0, sur: f.length }); const ids: string[] = []; let doc = ''
    try {
      doc = await cible()
      for (const x of f) { ids.push(await ajouter(doc, x)); set({ fait: ids.length, sur: f.length }) }
    } catch (e) { setErreur(`${ids.length ? `${ids.length} sur ${f.length} ajoutées. ` : ''}${messageErreur(e)}`) } finally { set(null) }
    if (doc) fini(doc, ids)
  }
  return { etat, erreur, recevoir }
}
export function BoutonsAjout({ a, suite }: { a: ReturnType<typeof useAjout>; suite?: boolean }) {
  const photo = useRef<HTMLInputElement>(null); const images = useRef<HTMLInputElement>(null)
  const lire = (e: React.ChangeEvent<HTMLInputElement>) => { void a.recevoir(e.target.files); e.target.value = '' }
  return <div className="rangee">
    <button type="button" className="btn principal" disabled={!!a.etat} onClick={() => photo.current?.click()}><Icone nom="camera" />{suite ? 'Photographier la suite' : 'Prendre une photo'}</button>
    <button type="button" className="btn" disabled={!!a.etat} onClick={() => images.current?.click()}><Icone nom="images" />Choisir des images</button>
    <input ref={photo} hidden type="file" accept="image/*" capture="environment" onChange={lire} data-essai="photo" />
    <input ref={images} hidden type="file" accept="image/*" multiple onChange={lire} data-essai="images" />
    <p role="status" className="second">{a.etat && (a.etat.sur > 1 ? `Traitement de l’image ${Math.min(a.etat.fait + 1, a.etat.sur)} sur ${a.etat.sur}…` : 'Traitement de la photo…')}</p>
  </div>
}
