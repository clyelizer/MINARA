import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ressourcesDeClasse } from '@/data'
import { EnTete, Icone, Vide } from '@/ui'
import { useClasseVue } from '@/ui/VoirClasse'
import { CarteSujet } from './Liste'
import { estBac, pasRecopie, sujetsDe } from './sujets.demo'

/** Tous les sujets d'un genre, avec filtres par matière et par année. */
export function Tous() {
  const c = useClasseVue()
  const [p, set] = useSearchParams()
  const bac = p.get('genre') === 'bac', mat = p.get('matiere') ?? '', an = p.get('annee') ?? ''
  const [n, setN] = useState(12)
  const tous = sujetsDe(c.id).filter((s) => estBac(s) === bac)
  const matieres = [...new Set(tous.map((s) => s.matiere))].sort((a, b) => a.localeCompare(b, 'fr'))
  const annees = [...new Set(tous.flatMap((s) => s.annee ?? []))].sort((a, b) => b - a)
  const liste = tous.filter((s) => (!mat || s.matiere === mat) && (!an || String(s.annee) === an)).sort((a, b) => (b.annee ?? 0) - (a.annee ?? 0))
  const liens = bac && !mat && !an ? ressourcesDeClasse(c.id).filter((r) => r.type === 'exam' && r.url && pasRecopie(r)) : []
  const choisir = (k: string, v: string) => { const q = new URLSearchParams(p); if (v) q.set(k, v); else q.delete(k); set(q, { replace: true }); setN(12) }
  return <><EnTete titre={bac ? 'Sujets du bac' : 'Sujets à composer'} sous={c.nom} retour={{ vers: `/examens${p.get('classe') ? `?classe=${c.id}` : ''}`, texte: 'Examens' }} />
    <div className="pile-l"><div className="exa-filtres">
      <label className="champ"><span>Matière</span><select className="saisie" value={mat} onChange={(e) => choisir('matiere', e.target.value)}><option value="">Toutes</option>{matieres.map((m) => <option key={m}>{m}</option>)}</select></label>
      {annees.length > 1 && <label className="champ"><span>Année</span><select className="saisie" value={an} onChange={(e) => choisir('annee', e.target.value)}><option value="">Toutes</option>{annees.map((a) => <option key={a}>{a}</option>)}</select></label>}</div>
      {liste.length ? <ul className="exa-cartes">{liste.slice(0, n).map((s) => <CarteSujet key={s.id} s={s} />)}</ul> : <Vide>Aucun sujet avec ces choix.</Vide>}
      {liste.length > n && <button type="button" className="btn" onClick={() => setN(n + 12)}>Voir plus, {liste.length - n} restants</button>}
      {liens.length > 0 && <details className="exa-liens"><summary>Pas encore recopiés dans l’application ({liens.length})</summary><p className="second petit">Ces documents sont sur d’autres sites. Une connexion est nécessaire.</p>
        <ul className="lignes">{liens.map((r) => <li key={r.id} className="ligne"><a href={r.url} target="_blank" rel="noopener noreferrer"><Icone nom="arrow-square-out" /><span className="txt"><strong>{r.titre}</strong><span>{r.auteur}</span></span></a></li>)}</ul></details>}
      {bac && <Link to={`/examens/regles?classe=${c.id}`}>Coefficients, durées et règles d’admission</Link>}
    </div></>
}
