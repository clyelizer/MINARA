import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { PLEIN, TRAIT } from './icones.gen'
import { SOURCES, type Ressource } from '@/data'

export type NomIcone = keyof typeof TRAIT
export const Icone = ({ nom, plein }: { nom: NomIcone; plein?: boolean }) => (
  <svg className="icone" viewBox="0 0 256 256" aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: (plein && PLEIN[nom]) || TRAIT[nom] }} />
)
export const iconeSure = (n: string): NomIcone => (n in TRAIT ? (n as NomIcone) : 'file-text')

/** En-tête de page : un seul h1, qui reçoit le focus à chaque changement d'écran (voir App). */
export function EnTete({ titre, sous, retour, children }: { titre: string; sous?: ReactNode; retour?: { vers: string; texte: string }; children?: ReactNode }) {
  useEffect(() => { document.title = titre === 'NekaLycee' ? titre : `${titre} · NekaLycee` }, [titre])
  return (
    <header className="tete">
      {retour && <Link className="retour" to={retour.vers}><Icone nom="caret-left" />{retour.texte}</Link>}
      <div className="tete-ligne"><div><h1 tabIndex={-1}>{titre}</h1>{sous && <p className="second">{sous}</p>}</div>{children}</div>
    </header>
  )
}
export const Avis = ({ icone = 'info', ton, children }: { icone?: NomIcone; ton?: 'at' | 'erreur'; children: ReactNode }) => (
  <div className={`avis ${ton ?? ''}`} role={ton === 'erreur' ? 'alert' : undefined}><Icone nom={icone} /><div>{children}</div></div>
)
export const Vide = ({ children, action }: { children: ReactNode; action?: ReactNode }) => <div className="vide"><p>{children}</p>{action}</div>
export const Chargement = ({ n = 3 }: { n?: number }) => <div className="pile" role="status"><span className="sr">Chargement</span>{Array.from({ length: n }, (_, i) => <div key={i} className="fantome" />)}</div>
export const Etiquette = ({ ton, children }: { ton?: 'at' | 'ok'; children: ReactNode }) => <span className={`etiq ${ton ?? ''}`}>{children}</span>

export function ProvenanceRessource({ r }: { r: Ressource }) {
  if (r.interne) return <span className="prov"><Icone nom="info" />Document recopié{r.auteur ? `, origine : ${r.auteur}` : ''}</span>
  const ok = r.source === 'official' && !r.copie
  return <span className={`prov ${ok ? 'ok' : 'at'}`}><Icone nom={ok ? 'seal-check' : 'warning-circle'} />{r.copie ? 'Copie d’un programme, non authentifiée' : ok ? SOURCES.official : `${SOURCES[r.source]}, contenu non relu`}</span>
}

/** Tiroir modal natif : Échap, bouton et clic sur le fond ferment ; le focus revient à l'élément d'origine. */
export function Tiroir({ ouvert, fermer, titre, children, pied }: { ouvert: boolean; fermer: () => void; titre: string; children: ReactNode; pied?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (ouvert && !d.open) d.showModal()
    if (!ouvert && d.open) d.close()
  }, [ouvert])
  return (
    <dialog ref={ref} className="tiroir" aria-labelledby={id} onClose={fermer} onClick={(e) => { if (e.target === e.currentTarget) fermer() }}>
      {ouvert && <>
        <header><h2 id={id}>{titre}</h2><button type="button" className="btn discret carre" aria-label="Fermer" onClick={fermer}><Icone nom="x" /></button></header>
        <div className="contenu">{children}</div>
        {pied && <footer>{pied}</footer>}
      </>}
    </dialog>
  )
}

/** Rail horizontal : flèches hors du contenu, désactivées aux extrémités sans perdre le focus. */
export function Rail({ titre, sous, quoi, tout, filtre, children }: { titre: string; sous?: string; quoi: string; tout?: { vers: string; texte: string }; filtre?: ReactNode; children: ReactNode }) {
  const id = useId()
  const ref = useRef<HTMLUListElement>(null)
  const [bord, set] = useState({ debut: true, fin: true })
  const mesurer = useCallback(() => {
    const r = ref.current
    if (r) set({ debut: r.scrollLeft <= 6, fin: r.scrollLeft + r.clientWidth >= r.scrollWidth - 6 })
  }, [])
  useEffect(() => {
    mesurer()
    const o = new ResizeObserver(mesurer)
    if (ref.current) { o.observe(ref.current); for (const c of ref.current.children) o.observe(c) }
    return () => o.disconnect()
  }, [mesurer, children])
  const aller = (sens: 1 | -1) => {
    const r = ref.current
    if (!r?.firstElementChild || (sens < 0 ? bord.debut : bord.fin)) return
    const pas = r.firstElementChild.getBoundingClientRect().width + 16
    r.scrollBy({ left: sens * Math.max(1, Math.floor(r.clientWidth / pas)) * pas, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }
  return (
    <section className="rail-bloc" aria-labelledby={id}>
      <header><div><h2 id={id}>{titre}</h2>{sous && <p>{sous}</p>}</div>
        {!(bord.debut && bord.fin) && <div className="fleches">
          <button type="button" className="fleche" aria-label={`${quoi} précédents`} aria-controls={`${id}r`} aria-disabled={bord.debut} onClick={() => aller(-1)}><Icone nom="caret-left" /></button>
          <button type="button" className="fleche" aria-label={`${quoi} suivants`} aria-controls={`${id}r`} aria-disabled={bord.fin} onClick={() => aller(1)}><Icone nom="caret-right" /></button>
        </div>}
      </header>
      {filtre && <div className="rail-filtre">{filtre}</div>}
      <ul className="rail" id={`${id}r`} ref={ref} tabIndex={0} aria-labelledby={id} onScroll={mesurer}>{children}</ul>
      {tout && <Link className="btn rail-tout" to={tout.vers} aria-label={`${tout.texte} : ${titre}`}>{tout.texte}<Icone nom="caret-right" /></Link>}
    </section>
  )
}

export function Onglets<T extends string>({ onglets, actif, choisir, nom, children }: { onglets: { id: T; texte: string }[]; actif: T; choisir: (id: T) => void; nom: string; children: ReactNode }) {
  const base = useId()
  return (<>
    <div className="onglets" role="tablist" aria-label={nom} onKeyDown={(e) => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
      if (!d) return
      const s = onglets[(onglets.findIndex((o) => o.id === actif) + d + onglets.length) % onglets.length]
      choisir(s.id); document.getElementById(`${base}${s.id}`)?.focus()
    }}>
      {onglets.map((o) => <button key={o.id} type="button" role="tab" id={`${base}${o.id}`} aria-selected={o.id === actif} aria-controls={`${base}p`} tabIndex={o.id === actif ? 0 : -1} onClick={() => choisir(o.id)}>{o.texte.replace(/ \d+$/, '')}{/ \d+$/.test(o.texte) && <span className="nb"> {o.texte.match(/\d+$/)![0]}</span>}</button>)}
    </div>
    <div role="tabpanel" id={`${base}p`} aria-labelledby={`${base}${actif}`}>{children}</div>
  </>)
}
