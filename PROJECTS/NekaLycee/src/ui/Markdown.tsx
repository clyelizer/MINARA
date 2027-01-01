import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { adresseImage } from '@/store/contenus'
import type { ImageDocument } from '@/data/documents'
import { FormuleBloc, Texte } from './Texte'
import { couper, decouperLigne, lireBloc, type Morceau } from './lireMarkdown'

type Jeton = () => Promise<string | undefined>
export interface Images { images: ImageDocument[]; jeton?: Jeton }

/** Une image de la base : la place est réservée tout de suite, l'image vient quand elle approche de l'écran. */
export function ImageBase({ image: i, jeton, alt }: { image: ImageDocument; jeton?: Jeton; alt?: string }) {
  const ref = useRef<HTMLSpanElement>(null), [vue, setVue] = useState(false), [src, setSrc] = useState<string | null>(), [essai, setEssai] = useState(0)
  useEffect(() => { const o = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { setVue(true); o.disconnect() } }, { rootMargin: '600px' }); if (ref.current) o.observe(ref.current); return () => o.disconnect() }, [])
  useEffect(() => { if (!vue) return; let vif = true; setSrc(undefined); adresseImage(i.id, jeton).then((u) => { if (vif) setSrc(u) }, () => { if (vif) setSrc(null) }); return () => { vif = false } }, [vue, i.id, essai]) // eslint-disable-line react-hooks/exhaustive-deps
  const nom = i.description || (alt && alt !== 'Figure' ? alt : 'Figure du document')
  return <span ref={ref} className="md-image" style={{ inlineSize: `min(100%, ${i.largeur}px)`, ...(src ? {} : { aspectRatio: `${i.largeur} / ${i.hauteur}` }) }}>
    {src ? <img src={src} alt={nom} width={i.largeur} height={i.hauteur} /> : src === null ? <button type="button" className="btn" onClick={() => setEssai(essai + 1)}>Image non chargée. Réessayer</button> : null}</span>
}
function Ligne({ t, x }: { t: string; x: Images }): ReactNode {
  return decouperLigne(t).map((m: Morceau, k) => {
    if (m.t === 'formule') return m.bloc ? <FormuleBloc key={k} tex={m.tex} /> : <Texte key={k}>{`$${m.tex}$`}</Texte>
    if (m.t === 'image') { const i = x.images.find((y) => y.nom === m.nom); return i ? <ImageBase key={k} image={i} jeton={x.jeton} alt={m.alt} /> : <span key={k} className="md-faux">Image absente : {m.nom}</span> }
    if (m.t === 'br') return <br key={k} />
    if (m.t === 'illisible') return <mark key={k}>[illisible]</mark>
    const C = m.style === 'gras' ? 'strong' : m.style === 'italique' ? 'em' : m.style === 'exposant' ? 'sup' : m.style === 'indice' ? 'sub' : m.style === 'souligne' ? 'u' : Fragment
    return <C key={k}>{m.style ? <Ligne t={m.texte} x={x} /> : m.texte}</C>
  })
}
function Bloc({ t, x }: { t: string; x: Images }) {
  const b = useMemo(() => lireBloc(t), [t])
  return <>{b.map((p, k) => p.t === 'titre' ? <h4 key={k} className="md-titre"><Ligne t={p.texte} x={x} /></h4>
    : p.t === 'tableau' ? <div key={k} className="tableau" tabIndex={0} role="group" aria-label="Tableau"><table><tbody>{p.lignes.map((l, i) => <tr key={i}>{l.map((c, j) => <td key={j} colSpan={c.large} rowSpan={c.haut}><Ligne t={c.texte} x={x} /></td>)}</tr>)}</tbody></table></div>
      : p.t === 'liste' ? <ul key={k} className="puces">{p.items.map((c, i) => <li key={i}><Ligne t={c} x={x} /></li>)}</ul>
        : <div key={k} className="md-p"><Ligne t={p.texte} x={x} /></div>)}</>
}
/** Texte d'un document, sans HTML inséré tel quel. Un très long texte s'affiche au fur et à mesure du défilement. */
export function Markdown({ children, ...x }: { children: string } & Images) {
  const blocs = useMemo(() => couper(children), [children]), [n, setN] = useState(60), fin = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (n >= blocs.length || !fin.current) return
    const o = new IntersectionObserver((e) => { if (e.some((y) => y.isIntersecting)) setN((v) => v + 60) }, { rootMargin: '1200px' }); o.observe(fin.current); return () => o.disconnect()
  }, [n, blocs.length])
  return <div className="md">{blocs.slice(0, n).map((t, k) => <Bloc key={k} t={t} x={x} />)}{n < blocs.length && <div ref={fin}><button type="button" className="btn" onClick={() => setN(n + 60)}>Afficher la suite</button></div>}</div>
}
