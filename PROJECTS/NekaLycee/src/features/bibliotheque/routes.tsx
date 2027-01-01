import { useEffect, useMemo, useState } from 'react'
import { Link, Route, Routes, useParams, useSearchParams } from 'react-router-dom'
import { classe, matiere, matieresDe, normaliser, pluriel, ressource, TYPES, type Bloc, type Fiche, type Ressource } from '@/data'
import { chargerFiche } from '@/data/fiches'
import { RESSOURCES } from '@/data/ressources'
import { db } from '@/store/db'
import { useTelechargements } from '@/store/telechargements'
import { Avis, Chargement, EnTete, Icone, iconeSure, ProvenanceRessource, Rail, Tiroir, Vide } from '@/ui'
import { ChampNote } from '@/ui/Note'
import { ACCES, BoutonFavori, LANGUES, Ouvrir } from '@/ui/Ressource'
import { Telecharger } from '@/ui/Telecharger'
import { FormuleBloc, Texte } from '@/ui/Texte'
import { useClasseVue, VoirClasse } from '@/ui/VoirClasse'
import { alterner } from '../examens/Liste'
import { CorpsExercice, Paragraphes } from '../examens/Enonce'
import { useAjouts } from './equipe'
import { depuisUrl, rayons, RAYONS, trier, versUrl, type Element, type Filtres, type Rayon } from './recherche'

const ANCIENS: Record<string, Rayon> = { video: 'videos', course: 'cours', exam: 'bac', platform: 'sites' }
function Liste() {
  const c = useClasseVue()
  const [p, set] = useSearchParams()
  const f = depuisUrl(p)
  const { donnees } = useTelechargements()
  const dl = useMemo(() => new Set(donnees?.map((t) => t.ressource)), [donnees])
  const [brouillon, setBrouillon] = useState<Filtres | null>(null)
  const tout = useMemo(() => rayons(c.id), [c.id])
  const rayon = (f.type in RAYONS ? f.type : ANCIENS[f.type]) as Rayon | undefined
  const [n, setN] = useState(12)
  const adresse = (x: Partial<Filtres>) => `/bibliotheque?${versUrl(p, { ...f, ...x })}`
  const appliquer = (x: Partial<Filtres>) => { setN(12); set(versUrl(p, { ...f, ...x }), { replace: true }) }
  const noms = Object.keys(RAYONS) as Rayon[]
  const vus = noms.filter((k) => !rayon || k === rayon).map((k) => ({ k, l: trier(tout[k], f, dl) })).filter((x) => x.l.length)
  const matieres = matieresDe(c.id).filter((m) => noms.some((k) => tout[k].some((x) => x.matiere === m.id)))
  const ajouts = useAjouts(c.id).filter((x) => !rayon && !f.hors && (!f.matiere || x.matiere === f.matiere) && normaliser(x.titre).includes(normaliser(f.q)))
  const b = brouillon ?? f
  const effacer = { q: '', matiere: '', type: '', source: '', corrige: false, hors: false }
  const compte = noms.filter((k) => !b.type || k === (b.type in RAYONS ? b.type : ANCIENS[b.type])).reduce((s, k) => s + trier(tout[k], b, dl).length, 0)
  const melange = (l: Element[]) => (f.matiere ? l : alterner(l, (x) => x.matiere ?? ''))
  return <><EnTete titre={rayon ? RAYONS[rayon].titre : 'Bibliothèque'} sous={c.nom} retour={rayon && { vers: adresse({ type: '' }), texte: 'Toute la bibliothèque' }} /><div className="pile-l">
    <div className="pile"><VoirClasse />
      <div className="rangee"><label className="rech"><Icone nom="magnifying-glass" /><span className="sr">Rechercher dans la bibliothèque</span><input type="search" placeholder="Matière, titre, année" value={f.q} onChange={(e) => appliquer({ q: e.target.value })} /></label>
        <button type="button" className="btn" aria-haspopup="dialog" onClick={() => setBrouillon({ ...f, type: rayon ?? '' })}><Icone nom="funnel-simple" />Filtrer</button></div>
      <div className="puces-mat" role="group" aria-label="Matière">{[{ id: '', nom: 'Toutes' }, ...matieres].map((m) => <button key={m.id} type="button" className="btn" aria-pressed={f.matiere === m.id} onClick={() => appliquer({ matiere: m.id })}>{m.nom}</button>)}</div>
      {f.hors && <div><button type="button" className="btn" aria-label="Retirer le filtre Sans connexion" onClick={() => appliquer({ hors: false })}>Sans connexion<Icone nom="x" /></button></div>}
    </div>
    {ajouts.length > 0 && <Rail titre="Ajoutés par l’équipe" sous="Relus avant publication, sur le site d’origine" quoi="Ajouts">{ajouts.map((x) => <CarteElement key={x.id} x={{ ...x, icone: x.genre === 'video' ? 'play' : 'arrow-square-out', ids: [] }} />)}</Rail>}
    {!vus.length ? !ajouts.length && <Vide action={<button type="button" className="btn" onClick={() => appliquer(effacer)}>Effacer la recherche et les filtres</button>}>Rien ne correspond{f.q ? ` à « ${f.q} »` : ''} pour {c.nom}.</Vide>
      : rayon ? vus.map(({ k, l }) => <section key={k} className="pile" aria-labelledby="res"><h2 id="res" role="status">{pluriel(l.length, 'résultat')}</h2><ul className="bib-grille">{l.slice(0, n).map((x) => <CarteElement key={x.id} x={x} />)}</ul>
        {l.length > n && <button type="button" className="btn" onClick={() => setN(n + 12)}>Voir plus, {l.length - n} restants</button>}</section>)
        : vus.map(({ k, l }) => <Rail key={k} titre={RAYONS[k].titre} sous={RAYONS[k].sous} quoi={RAYONS[k].quoi} tout={l.length > 3 ? { vers: adresse({ type: k }), texte: `Voir plus (${l.length})` } : undefined}>{melange(l).slice(0, 12).map((x) => <CarteElement key={x.id} x={x} />)}</Rail>)}
  </div>
    <Tiroir ouvert={brouillon !== null} fermer={() => setBrouillon(null)} titre="Filtrer" pied={<><button type="button" className="btn" onClick={() => setBrouillon({ ...b, matiere: '', type: '', hors: false })}>Effacer</button><button type="button" className="btn principal" onClick={() => { appliquer(b); setBrouillon(null) }}>Voir {pluriel(compte, 'résultat')}</button></>}>
      <div className="pile-l">
        <Choisir nom="Matière" valeur={b.matiere} changer={(v) => setBrouillon({ ...b, matiere: v })} options={matieres.map((m) => [m.id, m.nom])} tous="Toutes" />
        <Choisir nom="Type" valeur={b.type} changer={(v) => setBrouillon({ ...b, type: v })} options={noms.map((k) => [k, RAYONS[k].titre])} tous="Tous" />
        <label className="choix"><input type="checkbox" checked={b.hors} onChange={(e) => setBrouillon({ ...b, hors: e.target.checked })} /><strong>Disponible sans connexion</strong></label>
      </div></Tiroir></>
}
function CarteElement({ x }: { x: Element }) {
  const m = matiere(x.matiere)
  const dedans = <><span className="bib-haut"><Icone nom={m ? iconeSure(m.icone) : x.icone} />{m?.nom ?? 'Toutes matières'}</span><strong className="bib-titre">{x.titre}</strong><span className="bib-bas"><Icone nom={x.icone} />{x.detail}</span></>
  return <li className="bib-carte">{x.url ? <a href={x.url} target="_blank" rel="noopener noreferrer">{dedans}</a> : <Link to={x.vers!}>{dedans}</Link>}</li>
}
const Choisir = ({ nom, valeur, changer, options, tous }: { nom: string; valeur: string; changer: (v: string) => void; options: [string, string][]; tous: string }) => (
  <label className="champ"><span>{nom}</span><select className="saisie" value={valeur} onChange={(e) => changer(e.target.value)}><option value="">{tous}</option>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>)

const CORRIGE = { non: 'Non', oui: 'Oui', origine_non_verifiee: 'Oui, origine non vérifiée' }
function UneRessource() {
  const r = ressource(useParams().id)
  if (!r) return <Introuvable />
  const lignes: [string, string][] = [['Type', TYPES[r.type]], ['Auteur', r.auteur], ['Années', r.annees ?? 'Non précisées'], ['Classes', r.classes.length ? r.classes.map((x) => classe(x)?.court).join(', ') : 'Toutes'], ...(r.duree ? [['Durée', r.duree] as [string, string]] : []), ...(r.langue ? [['Langue', LANGUES[r.langue] ?? r.langue] as [string, string]] : []), ...(r.pays ? [['Programme', r.pays] as [string, string]] : []), ['Accès', ACCES[r.acces]], ['Corrigé', CORRIGE[r.corrige]], ['Page contrôlée le', new Date(r.controle).toLocaleDateString('fr-FR', { dateStyle: 'long' })]]
  return <><EnTete titre={r.titre} retour={{ vers: '/bibliotheque', texte: 'Bibliothèque' }} /><div className="pile-l">
    <ProvenanceRessource r={r} /><div className="rangee"><Ouvrir r={r} principal /><BoutonFavori r={r} /><Telecharger ressources={[r]} /></div>
    <dl className="fiche">{lignes.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    {r.url && <Avis icone="wifi-slash">Ce document est hébergé par un autre site. Il ne peut pas être téléchargé dans NekaLycee : les droits de redistribution ne sont pas établis.</Avis>}
    <div className="lecture"><ChampNote lien={{ ressource: r.id }} aide="Visibles par toi seul, sur cet appareil." /></div>
  </div></>
}

function Lecteur() {
  const { fiche: id } = useParams()
  const [f, set] = useState<Fiche | null | undefined>()
  useEffect(() => { // La copie téléchargée passe en premier.
    const r = RESSOURCES.find((x) => x.interne === id)
    const directe = () => chargerFiche(id).then((x) => set(x ?? null), () => set(null))
    db().then((b) => b.get('telechargements', r?.id ?? '')).then((t) => (t ? set(JSON.parse(t.contenu as string)) : directe()), directe)
  }, [id])
  if (f === undefined) return <Chargement />
  const r = f && ressource(f.ressource)
  if (!f || !r) return <Introuvable />
  const ch = r.chapitres[0]
  const suite = RESSOURCES.filter((x) => x.interne && x.groupe && x.groupe === r.groupe && x.matieres[0] === r.matieres[0])
  const suivante = suite[suite.findIndex((x) => x.id === r.id) + 1]
  let n = 0
  return <><EnTete titre={f.titre} retour={ch && r.chapitres.length === 1 ? { vers: `/cours/chapitre/${ch}`, texte: 'Chapitre' } : r.groupe ? { vers: `/cours/${r.matieres[0]}`, texte: 'Matière' } : { vers: `/bibliotheque/${r.id}`, texte: 'Fiche du document' }} />
    <div className="lecteur"><div className="pile" style={{ marginBlockEnd: 20 }}><ProvenanceRessource r={r} /><div className="rangee"><Telecharger ressources={[r]} /><BoutonFavori r={r} /></div></div>
      <article className="cahier">{f.blocs.map((b, i) => <UnBloc key={i} b={b} n={b.t === 'exercice' ? ++n : 0} />)}
        {f.a_verifier && <details className="doutes"><summary>Faits de ce chapitre encore à vérifier ({f.a_verifier.length})</summary><p>Ils sont écrits de mémoire, sans source lue. Un enseignant doit les confirmer.</p><ul className="puces">{f.a_verifier.map((t) => <li key={t}>{t}</li>)}</ul></details>}
        {suivante && <p><Link className="btn principal" to={`/bibliotheque/lire/${suivante.interne}`}>{/^(Exercices|Série d’exercices)/.test(suivante.titre) ? 'Passer aux exercices' : 'Leçon suivante'}<Icone nom="caret-right" /></Link></p>}</article>
      <aside className="notes-marge"><ChampNote lien={{ ressource: r.id }} aide="Visibles par toi seul, sur cet appareil." /></aside></div></>
}
const NIVEAUX = { 1: 'Application directe', 2: 'Pour consolider', 3: 'Pour approfondir' }
const Etapes = ({ l }: { l: string | string[] }) => <div className="pile">{(typeof l === 'string' ? [l] : l).map((t) => <p key={t}><Texte>{t}</Texte></p>)}</div>
function UnBloc({ b, n }: { b: Bloc; n: number }) {
  switch (b.t) {
    case 'titre': return <h2><Texte>{b.texte}</Texte></h2>
    case 'p': return <p><Texte>{b.texte}</Texte></p>
    case 'formule': return <FormuleBloc tex={b.texte} />
    case 'retenir': return <div className="retenir"><strong>À retenir</strong><p><Texte>{b.texte}</Texte></p></div>
    case 'definition': return <div className="retenir def"><strong>Définition</strong><p><Texte>{b.texte}</Texte></p></div>
    case 'attention': return <div className="retenir piege"><strong>Attention</strong><p><Texte>{b.texte}</Texte></p></div>
    case 'methode': return <div className="retenir"><strong><Texte>{`Méthode : ${b.titre}`}</Texte></strong><ol className="etapes">{b.etapes.map((t) => <li key={t}><Texte>{t}</Texte></li>)}</ol></div>
    case 'exemple': return <section className="exemple"><h3>Exemple</h3><p><Texte>{b.enonce}</Texte></p><Etapes l={b.corrige} /></section>
    case 'tableau': return <div className="tableau" tabIndex={0} role="group" aria-label="Tableau"><table><thead><tr>{b.entetes.map((t, i) => <th key={i} scope="col">{t && <Texte>{t}</Texte>}</th>)}</tr></thead><tbody>{b.lignes.map((l, i) => <tr key={i}>{l.map((t, j) => (j ? <td key={j}><Texte>{t}</Texte></td> : <th key={j} scope="row"><Texte>{t}</Texte></th>))}</tr>)}</tbody></table></div>
    case 'liste': return <ul className="puces">{b.items.map((t) => <li key={t}><Texte>{t}</Texte></li>)}</ul>
    case 'exercice': return <section className="exo"><span className="num" aria-hidden="true">Ex. {n}</span><h3 className="sr">Exercice {n}</h3>{b.niveau && <p className="petit second">{NIVEAUX[b.niveau]}</p>}{b.titre && <p><strong><Texte>{b.titre}</Texte></strong></p>}<CorpsExercice e={b} />{b.questions?.map((q, i) => <Paragraphes key={i} t={q} />)}{b.doute && <p className="petit second">Énoncé à vérifier : <Texte>{b.doute}</Texte></p>}{b.corrige ? <details><summary>Voir le corrigé</summary><Etapes l={b.corrige} /></details> : <p className="petit second">Corrigé à venir</p>}</section>
  }
}
const Introuvable = () => <><EnTete titre="Document introuvable" retour={{ vers: '/bibliotheque', texte: 'Bibliothèque' }} /><Vide action={<Link className="btn" to="/bibliotheque">Ouvrir la bibliothèque</Link>}>Ce document n’existe pas ou a été retiré.</Vide></>
export type { Ressource }
export default function Bibliotheque() {
  return <Routes><Route index element={<Liste />} /><Route path="lire/:fiche" element={<Lecteur />} /><Route path=":id" element={<UneRessource />} /></Routes>
}
