import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { classe, matiere, matieresDe, normaliser, pluriel, ressource, TYPES, type Ressource } from '@/data'
import { GENRES, versionDocuments } from '@/data/documents'
import { useContenus, useDocument } from '@/store/contenus'
import { useClasse } from '@/store/profil'
import { useTelechargements } from '@/store/telechargements'
import { Avis, Chargement, EnTete, Icone, iconeSure, ProvenanceRessource, Rail, Tiroir, Vide } from '@/ui'
import { ChampNote } from '@/ui/Note'
import { ACCES, BoutonFavori, LANGUES, Ouvrir } from '@/ui/Ressource'
import { Telecharger } from '@/ui/Telecharger'
import { ExerciceLu } from '@/ui/Exercice'
import { Markdown } from '@/ui/Markdown'
import { useClasseVue, VoirClasse } from '@/ui/VoirClasse'
import { alterner } from '../examens/Liste'
import { useAjouts } from './equipe'
import { depuisUrl, rayons, RAYONS, trier, versUrl, type Element, type Filtres, type Rayon } from './recherche'

const ANCIENS: Record<string, Rayon> = { video: 'videos', course: 'cours', exam: 'bac', platform: 'sites' }
function Liste() {
  const c = useClasseVue()
  const phase = useContenus(c.id), recu = versionDocuments()
  const [p, set] = useSearchParams()
  const f = depuisUrl(p)
  const { donnees } = useTelechargements()
  const dl = useMemo(() => new Set(donnees?.map((t) => t.ressource)), [donnees])
  const [brouillon, setBrouillon] = useState<Filtres | null>(null)
  const tout = useMemo(() => rayons(c.id), [c.id, recu]) // eslint-disable-line react-hooks/exhaustive-deps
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
    {phase === 'injoignable' && <Avis icone="wifi-slash">Les documents de NekaLycee n’ont pas pu être chargés. Ils arriveront dès le retour de la connexion.</Avis>}
    {phase === 'charge' && <Chargement n={1} />}
    {!vus.length ? !ajouts.length && phase !== 'charge' && <Vide action={<button type="button" className="btn" onClick={() => appliquer(effacer)}>Effacer la recherche et les filtres</button>}>Rien ne correspond{f.q ? ` à « ${f.q} »` : ''} pour {c.nom}.</Vide>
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
  const { id } = useParams()
  const r = ressource(id)
  if (r?.interne || /^[0-9a-f-]{36}$/.test(id ?? '')) return <Navigate to={`/bibliotheque/lire/${id}`} replace />
  if (!r) return <Introuvable />
  const lignes: [string, string][] = [['Type', TYPES[r.type]], ['Auteur', r.auteur], ['Années', r.annees ?? 'Non précisées'], ['Classes', r.classes.length ? r.classes.map((x) => classe(x)?.court).join(', ') : 'Toutes'], ...(r.duree ? [['Durée', r.duree] as [string, string]] : []), ...(r.langue ? [['Langue', LANGUES[r.langue] ?? r.langue] as [string, string]] : []), ...(r.pays ? [['Programme', r.pays] as [string, string]] : []), ['Accès', ACCES[r.acces]], ['Corrigé', CORRIGE[r.corrige]], ['Page contrôlée le', new Date(r.controle).toLocaleDateString('fr-FR', { dateStyle: 'long' })]]
  return <><EnTete titre={r.titre} retour={{ vers: '/bibliotheque', texte: 'Bibliothèque' }} /><div className="pile-l">
    <ProvenanceRessource r={r} /><div className="rangee"><Ouvrir r={r} principal /><BoutonFavori r={r} /><Telecharger ressources={[r]} /></div>
    <dl className="fiche">{lignes.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    {r.url && <Avis icone="wifi-slash">Ce document est hébergé par un autre site. Il ne peut pas être téléchargé dans NekaLycee : les droits de redistribution ne sont pas établis.</Avis>}
    <div className="lecture"><ChampNote lien={{ ressource: r.id }} aide="Visibles par toi seul, sur cet appareil." /></div>
  </div></>
}

/** Lit un document de la base : leçon, série d'exercices ou sujet. */
function Lecteur() {
  const { fiche: id } = useParams(), { hash } = useLocation()
  const f = useDocument(id), mienne = useClasse()
  const cible = f && f !== 'erreur' && hash.startsWith('#ex-') ? hash.slice(4) : '', rang = cible && f && f !== 'erreur' ? f.exercices.findIndex((e) => e.id === cible) : -1
  const [n, setN] = useState(PAS)
  useEffect(() => { if (rang >= 0) { setN(Math.ceil((rang + 1) / PAS) * PAS); setTimeout(() => document.getElementById(`ex-${cible}`)?.scrollIntoView(), 50) } }, [rang, cible])
  if (f === undefined) return <Chargement />
  if (f === 'erreur') return <><EnTete titre="Document non chargé" retour={{ vers: '/bibliotheque', texte: 'Bibliothèque' }} /><Avis ton="erreur" icone="wifi-slash">Ce document n’est pas encore sur ce téléphone. Connecte-toi à Internet pour l’ouvrir une première fois.</Avis></>
  const r = f && ressource(f.id)
  if (f?.genre === 'quiz') return <Navigate to={`/cours/quiz/${f.id}`} replace />
  if (!f || !r) return <Introuvable />
  const m = f.matieres.find((x) => x.startsWith(`${mienne?.id}-`)) ?? f.matieres[0]
  const seul = f.exercices.length === 1
  return <><EnTete titre={f.titre} sous={[GENRES[f.genre], matiere(m)?.nom, f.annee].filter(Boolean).join(', ')} retour={m ? { vers: `/cours/${m}`, texte: matiere(m)?.nom ?? 'Matière' } : { vers: '/bibliotheque', texte: 'Bibliothèque' }} />
    <div className="lecteur"><div className="pile" style={{ marginBlockEnd: 20 }}><ProvenanceRessource r={r} /><div className="rangee"><Telecharger ressources={[r]} /><BoutonFavori r={r} />{(f.genre === 'examen' || f.genre === 'devoir') && <Link className="btn" to={`/examens/${f.id}`}><Icone nom="play" />Composer ce sujet</Link>}</div>
      {!seul && f.exercices.length > 5 && <details className="exa-voir"><summary>Aller à un exercice ({f.exercices.length})</summary><ul className="puces">{f.exercices.map((e, i) => <li key={e.id}><Link to={`#ex-${e.id}`} replace>{e.titre || `Exercice ${i + 1}`}</Link></li>)}</ul></details>}</div>
      <article className="md-page">{f.consignes && <Markdown images={f.images}>{f.consignes}</Markdown>}
        {f.exercices.slice(0, n).map((e, i) => f.genre === 'lecon' && seul ? <Markdown key={e.id} images={f.images}>{e.markdown}</Markdown> : <ExerciceLu key={e.id} e={e} n={i + 1} images={f.images} />)}
        {f.exercices.length > n && <button type="button" className="btn" onClick={() => setN(n + PAS)}>Voir la suite, {f.exercices.length - n} de plus</button>}</article>
      <aside className="notes-marge"><ChampNote lien={{ ressource: r.id }} aide="Visibles par toi seul, sur cet appareil." /></aside></div></>
}
const PAS = 15
const Introuvable = () => <><EnTete titre="Document introuvable" retour={{ vers: '/bibliotheque', texte: 'Bibliothèque' }} /><Vide action={<Link className="btn" to="/bibliotheque">Ouvrir la bibliothèque</Link>}>Ce document n’existe pas ou a été retiré.</Vide></>
export type { Ressource }
export default function Bibliotheque() {
  return <Routes><Route index element={<Liste />} /><Route path="lire/:fiche" element={<Lecteur />} /><Route path=":id" element={<UneRessource />} /></Routes>
}
