import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { EnTete, Icone, Vide } from '@/ui'
import { pct, rechercher, type Ligne, type Mentions } from './calcul'
import { ChoixSession, Demo, Distinctions, Evolution, Origine, Provenance, Resume, Series, statutDe, usePalmares, type Contexte } from './commun'

const MENTIONS: [keyof Mentions, string][] = [['excellent', 'Excellent'], ['tresBien', 'Très bien'], ['bien', 'Bien'], ['assezBien', 'Assez bien'], ['passable', 'Passable']]
export const Introuvable = ({ c }: { c: Contexte }) => <><EnTete titre="Lycée introuvable" retour={{ vers: c.lien(''), texte: 'Palmarès' }} /><Vide action={<Link className="btn" to={c.lien('')}>Chercher un lycée</Link>}>Aucune fiche ne correspond à cette adresse.</Vide></>

export function Fiche() {
  const c = usePalmares()
  const { slug } = useParams()
  const l = c.lignes.find((x) => x.lycee.slug === slug)
  if (!l) return <Introuvable c={c} />
  const r = l.resultat
  return <>
    <EnTete titre={l.lycee.nom} sous={`${l.lycee.commune}, ${l.lycee.academie}`} retour={{ vers: c.lien(''), texte: 'Palmarès' }}><ChoixSession c={c} /></EnTete>
    <Demo c={c} />
    <div className="pal-fiche">
      <div className="pal-carte"><article><Resume l={l} titre={<h2 className="sr">Résultat {c.session}</h2>}>{l.motif && <p className="second petit" style={{ marginBlockStart: 8 }}>{l.motif}</p>}</Resume></article></div>
      <div className="rangee"><Link className="btn principal" to={c.lien('/comparer', { l: l.lycee.slug })}><Icone nom="arrows-left-right" />Comparer</Link><Link className="btn" to={c.lien(`/signaler/${l.lycee.slug}`)}><Icone nom="flag" />Signaler une erreur</Link></div>
      <div className="pal-blocs">
        <section><h2>Résultats par série</h2><Series l={l} /></section>
        <section><h2>Évolution</h2><Evolution l={l} /></section>
        <section><h2>Mentions</h2>{l.mentions ? <dl className="pal-def">{MENTIONS.map(([k, t]) => <div key={k} style={{ display: 'contents' }}><dt>{t}</dt><dd>{l.mentions![k]}</dd></div>)}</dl> : <p className="second petit">Mentions non disponibles.</p>}</section>
        <section><h2>Repères</h2><dl className="pal-def">
          <dt>Rang national</dt><dd>{l.rang ?? 'Aucun rang'}{l.rang !== null && ', calculé par NekaLycee'}</dd>
          <dt>Rang dans l’académie</dt><dd>{l.rangAcademie ?? 'Aucun rang'}</dd>
          <dt>Inscrits</dt><dd>{r?.inscrits ?? 'Non connus'}</dd><dt>Candidats présents</dt><dd>{r?.candidats ?? 'Non connus'}</dd>
          <dt>Statut</dt><dd>{statutDe(l.lycee.statut)}</dd><dt>Région</dt><dd>{l.lycee.region}</dd><dt>Coordonnées</dt><dd>À vérifier</dd></dl></section>
        {l.distinctions.length > 0 && <section><h2>Distinctions</h2><Distinctions l={l} /></section>}
        <section><h2>D’où viennent ces chiffres</h2>{r && <Provenance r={r} />}<Origine l={l} c={c} /></section>
      </div>
    </div></>
}

export function Comparer() {
  const c = usePalmares()
  const [q, setQ] = useState('')
  const slugs = [...new Set((c.p.get('l') ?? '').split(',').filter(Boolean))]
  const choisis = slugs.flatMap((s) => c.lignes.find((l) => l.lycee.slug === s) ?? []).slice(0, 3)
  const poser = (x: Ligne[]) => c.regler({ l: x.map((l) => l.lycee.slug).join(',') })
  const propositions = q.trim() ? rechercher(c.lignes.filter((l) => !choisis.includes(l)), q).slice(0, 5) : []
  const nd = <span className="second" style={{ fontWeight: 400 }}>Non connu</span>
  const series = [...new Set(choisis.flatMap((l) => l.series.map((s) => s.code)))]
  const criteres: [string, (l: Ligne) => React.ReactNode][] = [
    ['Taux de réussite', (l) => (l.taux !== null ? pct(l.taux) : nd)], ['Rang national', (l) => l.rang ?? 'Aucun rang'], ['Rang dans l’académie', (l) => l.rangAcademie ?? 'Aucun rang'],
    ['Admis', (l) => l.resultat?.admis ?? nd], ['Candidats présents', (l) => l.resultat?.candidats ?? nd], ['Statut', (l) => statutDe(l.lycee.statut)], ['Académie', (l) => l.lycee.academie],
    ...series.map((s): [string, (l: Ligne) => React.ReactNode] => [`Série ${s}`, (l) => { const x = l.series.find((y) => y.code === s); return !x ? 'Pas de résultat' : x.masquee ? 'Masqué' : x.taux !== null ? pct(x.taux) : `${x.admis} admis` }]),
    ['Provenance', (l) => (l.resultat ? <Provenance r={l.resultat} /> : nd)],
  ]
  return <>
    <EnTete titre="Comparer des lycées" sous="Trois au plus, sur la même session" retour={{ vers: c.lien(''), texte: 'Palmarès' }}><ChoixSession c={c} /></EnTete>
    <Demo c={c} />
    <div className="pal">
      {choisis.length < 3 ? <section className="pile"><h2>Ajouter un lycée</h2><label className="rech"><Icone nom="magnifying-glass" /><span className="sr">Rechercher un lycée à comparer</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom du lycée ou ville" /></label>
        <div role="status" className="sr">{q.trim() ? `${propositions.length} propositions` : ''}</div>
        {propositions.length > 0 && <ul className="lignes">{propositions.map((l) => <li key={l.lycee.slug} className="ligne"><button type="button" className="zone" onClick={() => { poser([...choisis, l]); setQ('') }}><Icone nom="plus" /><span className="txt"><strong>{l.lycee.nom}</strong><span>{l.lycee.commune}</span></span></button></li>)}</ul>}
        {q.trim() && !propositions.length && <p className="second">Aucun lycée ne correspond à « {q} ».</p>}</section>
        : <p className="second">Trois lycées choisis. Retires-en un pour en ajouter un autre.</p>}
      {choisis.length ? <table className="pal-comp"><caption className="sr">Comparaison, session {c.session}</caption>
        <thead><tr>{choisis.map((l) => <th key={l.lycee.slug} scope="col" id={`c-${l.lycee.slug}`}><Link to={c.lien(`/lycee/${l.lycee.slug}`)} className="titre-2l" title={l.lycee.nom}>{l.lycee.nom}</Link><button type="button" className="btn discret carre" aria-label={`Retirer ${l.lycee.nom}`} onClick={() => poser(choisis.filter((x) => x !== l))}><Icone nom="x" /></button></th>)}</tr></thead>
        {criteres.map(([t, f], i) => <tbody key={t}><tr><th scope="rowgroup" colSpan={choisis.length} id={`k${i}`}>{t}</th></tr><tr>{choisis.map((l) => <td key={l.lycee.slug} headers={`c-${l.lycee.slug} k${i}`}>{f(l)}</td>)}</tr></tbody>)}</table>
        : <Vide>Aucun lycée choisi. Cherche un lycée ci-dessus pour commencer.</Vide>}
    </div></>
}
