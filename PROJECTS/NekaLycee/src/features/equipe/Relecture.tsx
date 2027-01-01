import { useDeferredValue, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { classe, matiere } from '@/data'
import type { ImageDocument } from '@/data/documents'
import { nouvelId } from '@/store/db'
import { Avis, Icone, Tiroir, Vide } from '@/ui'
import { Markdown } from '@/ui/Markdown'
import { Champ, Page, useOperation } from './commun'
import { Charge, ListeControle } from './Contenus'
import { decouper, morceaux } from './decoupe'
import { preparerImage } from './depot'
import { ajouterImage, controler, enregistrerTexte, jeton, modifiable, type Controle, type Dossier } from './documents'
import { Refus } from './regles'
import { change } from '@/store/db'

interface Piece { cle: string; id?: string; epreuve: number; numero: string; libelle: string; titre: string; markdown: string; chapitres: string[]; corrige: string }
const premiereLigne = (t: string) => t.split('\n').find((x) => x.trim())?.replace(/[#*_$]/g, '').trim().slice(0, 80) ?? ''

/** Sous le titre : la première phrase de l'énoncé, pas son titre répété. */
const extrait = (t: string) => premiereLigne(t.split('\n').filter((x) => !/^\s*(#|\*\*[^*]+\*\*\s*$)/.test(x)).join('\n')) || premiereLigne(t)

export function Relecture() {
  const { id = '' } = useParams()
  return <Page titre="Relire et découper" retour={{ vers: `/equipe/contenus/${id}`, texte: 'Document' }}>{({ moi }) => <Charge id={id}>{(d) => modifiable({ ...d, genre: d.doc.genre }, moi) ? <Atelier key={id} d={d} /> : <Vide>Ce document ne se modifie pas à cette étape.</Vide>}</Charge>}</Page>
}
function Atelier({ d }: { d: Dossier }) {
  // L'état de départ est lu une seule fois : une actualisation en arrière-plan n'efface jamais une saisie.
  const [version, setVersion] = useState(d.doc.version), [consignes, setConsignes] = useState(d.doc.consignes), [images, setImages] = useState<ImageDocument[]>(d.doc.images)
  const [l, setL] = useState<Piece[]>(() => d.doc.exercices.map((e) => ({ cle: e.id, id: e.id, epreuve: e.epreuve, numero: '', libelle: e.libelle, titre: e.titre, markdown: e.markdown, chapitres: e.chapitres, corrige: e.solution })))
  const [i, setI] = useState(d.doc.exercices.length ? 0 : -1), [sale, setSale] = useState(false), [ctl, setCtl] = useState<Controle | null>(null), [alertes, setAlertes] = useState(d.alertes), [retires, setRetires] = useState<{ p: Piece; i: number }[]>([])
  const { lancer, occupe, retour, effacer } = useOperation(), zone = useRef<HTMLTextAreaElement>(null)
  const p = i < 0 ? undefined : l[i], texte = p ? p.markdown : consignes, apercu = useDeferredValue(texte), corrigeVu = useDeferredValue(p?.corrige ?? '')
  const toucher = () => { setSale(true); setCtl(null); effacer() }
  const maj = (x: Partial<Piece>) => { setL(l.map((y, j) => (j === i ? { ...y, ...x } : y))); toucher() }
  const ecrire = (t: string) => { if (p) maj({ markdown: t }); else { setConsignes(t); toucher() } }
  useEffect(() => { if (!sale) return; const f = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener('beforeunload', f); return () => removeEventListener('beforeunload', f) }, [sale])

  const nouvelle = (markdown: string, x: Partial<Piece> = {}): Piece => ({ cle: nouvelId(), epreuve: 1, numero: '', libelle: '', titre: premiereLigne(markdown), markdown, chapitres: [], corrige: '', ...x })
  const couper = () => {
    const t = texte, c = zone.current?.selectionStart ?? 0, k = t.lastIndexOf('\n', Math.max(0, c - 1)) + 1, avant = t.slice(0, k).trimEnd(), apres = t.slice(k).trimStart()
    if (!avant.trim() || !apres.trim()) { void lancer(async () => { throw new Refus('Placez le curseur sur la première ligne du nouvel exercice, puis coupez.') }); return }
    const n = nouvelle(apres, p ? { epreuve: p.epreuve, chapitres: p.chapitres } : {})
    if (p) setL([...l.slice(0, i), { ...p, markdown: avant }, n, ...l.slice(i + 1)]); else { setConsignes(avant); setL([n, ...l]) }
    setI(i + 1); toucher()
  }
  const fusionner = () => { // l'exercice fusionné rejoint celui qui le précède, ou les consignes
    if (!p) return
    if (i === 0) { setConsignes([consignes, p.markdown].filter((x) => x.trim()).join('\n\n')); setL(l.slice(1)); setI(-1) }
    else { const a = l[i - 1]; setL([...l.slice(0, i - 1), { ...a, markdown: `${a.markdown.trimEnd()}\n\n${p.markdown.trimStart()}`, corrige: [a.corrige, p.corrige].filter((x) => x.trim()).join('\n\n'), chapitres: [...new Set([...a.chapitres, ...p.chapitres])] }, ...l.slice(i + 1)]); setI(i - 1) }
    toucher()
  }
  const retirer = () => { if (!p) return; setRetires([...retires, { p, i }]); setL(l.filter((_, j) => j !== i)); setI(Math.min(i, l.length - 2)); toucher() }
  const remettre = () => { const r = retires.at(-1); if (!r) return; const k = Math.min(r.i, l.length); setL([...l.slice(0, k), r.p, ...l.slice(k)]); setI(k); setRetires(retires.slice(0, -1)); toucher() }
  const deplacer = (s: 1 | -1) => { const j = i + s; if (!p || j < 0 || j >= l.length) return; const n = [...l]; [n[i], n[j]] = [n[j], n[i]]; setL(n); setI(j); toucher() }
  const [demande, setDemande] = useState(false)
  const redecouper = () => {
    const m = morceaux(decouper([consignes, ...l.map((x) => x.markdown)].filter((x) => x.trim()).join('\n\n')))
    // Un exercice dont le texte n'a pas bougé garde son identité, son chapitre et son corrigé.
    const reste = [...l]; const n = m.exercices.map((e) => { const k = reste.findIndex((x) => x.markdown.trim() === e.markdown.trim()); return k >= 0 ? reste.splice(k, 1)[0] : nouvelle(e.markdown, { epreuve: e.epreuve, numero: e.numero, libelle: e.libelle, titre: e.libelle }) })
    setConsignes(m.consignes); setL(n); setI(n.length ? 0 : -1); setDemande(false); toucher()
  }
  const mettreImage = (f?: File) => f && void lancer(async () => {
    try {
      const x = await preparerImage(f.name.normalize('NFD').replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^[^a-zA-Z0-9]+/, '') || 'image.webp', f), nom = await ajouterImage(d.doc.id, x)
      const c = zone.current?.selectionStart ?? texte.length; ecrire(`${texte.slice(0, c).trimEnd()}\n\n![Figure](images/${nom})\n\n${texte.slice(c).trimStart()}`)
      const { client, ok } = await import('@/store/compte'), a = (await ok((await client()).from('document_assets').select('id').eq('document_id', d.doc.id).eq('name', nom).limit(1)) as { id: string }[])[0]
      setImages((y) => [...y.filter((z) => z.nom !== nom), { id: a.id, nom, largeur: x.largeur, hauteur: x.hauteur, description: '' }])
    } catch (e) { throw e instanceof Refus ? e : new Refus((e as Error).message) }
  })
  const enregistrer = () => lancer(async () => {
    const v = await enregistrerTexte(d.doc.id, version, consignes, l.map(({ cle: _, ...x }) => ({ ...x, numero: x.numero || x.libelle.replace(/^\D+/, '') })))
    // Les nouveaux exercices ont reçu leur identifiant : il faut le connaître avant l'enregistrement suivant.
    const { client, ok } = await import('@/store/compte'), ids = await ok((await client()).from('exercises').select('id,position').eq('document_id', d.doc.id).eq('active', true).order('position')) as { id: string; position: number }[]
    setL((y) => y.map((x, k) => ({ ...x, id: ids[k]?.id ?? x.id }))); setVersion(v); setSale(false); setAlertes([]); setRetires([]); change('divers')
  }, 'Enregistré. L’ancienne version est gardée.')
  const verifier = () => void lancer(async () => setCtl(await controler(d.doc.genre, consignes, l, images.map((x) => x.nom))))
  const chapitres = d.doc.matieres.flatMap((id) => { const m = matiere(id); return m ? m.modules.flatMap((x) => x.chapitres.map((c): [string, string] => [c.id, d.doc.matieres.length > 1 ? `${c.titre} (${classe(m.classe)?.court})` : c.titre])) : [] })
  return <div className="pile">
    <p className="second">{d.doc.titre}</p>
    <div className="rangee eq-barre"><button type="button" className="btn principal" disabled={occupe || (!sale && !alertes.length)} onClick={() => void enregistrer()}><Icone nom="floppy-disk" />{sale ? 'Enregistrer' : alertes.length ? 'Valider la découpe' : 'Tout est enregistré'}</button><button type="button" className="btn" disabled={occupe} onClick={verifier}><Icone nom="check" />Vérifier le texte</button>
      {retires.length > 0 && <button type="button" className="btn" onClick={remettre}>Remettre l’exercice retiré</button>}
      {demande ? <><button type="button" className="btn danger" onClick={redecouper}>Oui, refaire la découpe</button><button type="button" className="btn" onClick={() => setDemande(false)}>Garder la mienne</button></> : <button type="button" className="btn discret" onClick={() => setDemande(true)}>Refaire la découpe automatique</button>}</div>
    {alertes.length > 0 && <Avis ton="at" icone="warning-circle">À contrôler : {alertes.join(' ; ')}. Enregistrer vaut contrôle de la découpe.</Avis>}
    {retour}{ctl && <ListeControle c={ctl} />}<Garde actif={sale} />
    <div className="eq-atelier">
      <nav aria-label="Exercices du document"><ol className="eq-pieces"><li><button type="button" aria-current={i === -1 || undefined} onClick={() => setI(-1)}><strong>Consignes</strong><span>{extrait(consignes) || 'Vide'}</span></button></li>
        {l.map((x, j) => <li key={x.cle}><button type="button" aria-current={j === i || undefined} onClick={() => setI(j)}><strong>{j + 1}. {x.titre || x.libelle || 'Sans titre'}</strong><span>{extrait(x.markdown)}</span></button></li>)}</ol>
        <button type="button" className="btn" onClick={() => { setL([...l, nouvelle('', { titre: '' })]); setI(l.length); toucher() }}><Icone nom="plus" />Ajouter un exercice</button></nav>
      <section className="pile" aria-label={p ? `Exercice ${i + 1}` : 'Consignes'}>
        {p && <Champ nom="Titre"><input className="saisie" value={p.titre} onChange={(e) => maj({ titre: e.target.value })} /></Champ>}
        <div className="rangee"><button type="button" className="btn" onClick={couper}>Couper au curseur</button>{p && <button type="button" className="btn" onClick={fusionner}>{i ? 'Joindre au précédent' : 'Joindre aux consignes'}</button>}
          <label className="btn eq-fichier"><Icone nom="images" />Ajouter une image<input type="file" accept="image/*" disabled={occupe} onChange={(e) => { mettreImage(e.target.files?.[0]); e.target.value = '' }} /></label>
          {p && <><button type="button" className="btn carre" aria-label="Monter" disabled={i === 0} onClick={() => deplacer(-1)}><Icone nom="arrow-up" /></button><button type="button" className="btn carre" aria-label="Descendre" disabled={i === l.length - 1} onClick={() => deplacer(1)}><Icone nom="arrow-down" /></button><button type="button" className="btn danger" onClick={retirer}><Icone nom="trash" />Retirer</button></>}</div>
        <div className="eq-deux"><label className="champ"><span>Texte</span><textarea ref={zone} key={p?.cle ?? 'c'} className="saisie eq-texte" value={texte} onChange={(e) => ecrire(e.target.value)} spellCheck /></label>
          <div className="champ"><span>Aperçu</span><div className="md-page eq-apercu">{apercu.trim() ? <Markdown images={images} jeton={jeton}>{apercu}</Markdown> : <p className="second">Rien à afficher.</p>}</div></div></div>
        {p && <>
          {chapitres.length ? <fieldset className="pile eq-choix"><legend className="eq-legende">Chapitre</legend>{p.id && d.indices[p.id] && <small className="second">Thème repéré : {d.indices[p.id]}</small>}<div className="eq-cases">{chapitres.map(([v, t]) => <label key={v} className="choix"><input type="checkbox" checked={p.chapitres.includes(v)} onChange={() => maj({ chapitres: p.chapitres.includes(v) ? p.chapitres.filter((x) => x !== v) : [...p.chapitres, v] })} /><span>{t}</span></label>)}</div></fieldset>
            : <Avis>{d.doc.matieres.length ? 'Aucun chapitre n’est encore recensé pour cette matière.' : <>Pour ranger les exercices par chapitre, choisissez d’abord la classe et la matière dans <Link to={`/equipe/contenus/${d.doc.id}/fiche`}>la fiche</Link>.</>}</Avis>}
          <details className="eq-plus" key={`c${p.cle}`} open={!!p.corrige}><summary>Corrigé</summary><div className="eq-deux"><label className="champ"><span>{d.doc.genre === 'quiz' ? 'Explication' : 'Corrigé'} d’origine, facultatif</span><textarea className="saisie eq-texte court" value={p.corrige} onChange={(e) => maj({ corrige: e.target.value })} /></label>{corrigeVu.trim() && <div className="champ"><span>Aperçu</span><div className="md-page"><Markdown images={images} jeton={jeton}>{corrigeVu}</Markdown></div></div>}</div></details></>}
      </section></div></div>
}
/** Prévient avant de quitter la page avec des changements non enregistrés. */
function Garde({ actif }: { actif: boolean }) {
  const [vers, setVers] = useState<string | null>(null), aller = useNavigate()
  useEffect(() => {
    if (!actif) { setVers(null); return }
    const f = (e: MouseEvent) => { const a = (e.target as Element).closest?.('a[href]'); if (!a || a.getAttribute('target') === '_blank' || e.ctrlKey || e.metaKey) return; e.preventDefault(); e.stopPropagation(); setVers(a.getAttribute('href')) }
    document.addEventListener('click', f, true); return () => document.removeEventListener('click', f, true)
  }, [actif])
  return <Tiroir ouvert={!!vers} fermer={() => setVers(null)} titre="Quitter sans enregistrer ?" pied={<><button type="button" className="btn" onClick={() => setVers(null)}>Rester ici</button><button type="button" className="btn danger" onClick={() => aller(vers!)}>Quitter</button></>}><p>Vos changements ne sont pas enregistrés.</p></Tiroir>
}
