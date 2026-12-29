import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CLASSES, classe as trouver, matiere, matieresDe, pluriel, ressourcesDeClasse, type Ressource } from '@/data'
import { useClasse } from '@/store/profil'
import type { Tentative } from '@/store/db'
import { Avis, EnTete, Icone, ProvenanceRessource, Vide } from '@/ui'
import { duree, ecoule, restant } from './chrono'
import { aRepondu, useTentatives } from './tentatives'
import { etapes, sujet, sujetsDe, type Sujet } from './sujets.demo'

export const Demo = () => <span className="prov at"><Icone nom="warning-circle" />Brouillon, à relire par un enseignant</span>
const jour = (ms: number) => new Date(ms).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

export function Liste() {
  const profil = useClasse()
  const [params, setParams] = useSearchParams()
  const vue = trouver(params.get('classe')) ?? profil ?? CLASSES[0]
  const terminale = vue.niveau === 'TERM'
  const sujets = sujetsDe(vue.id)
  const matieresNotres = [...new Set(sujets.map((x) => x.matiere))].sort((a, b) => a.localeCompare(b, 'fr'))
  const [notre, setNotre] = useState(''), [n2, setN2] = useState(8)
  const affiches = sujets.filter((x) => !matieresNotres.includes(notre) || x.matiere === notre)
  const [choix, setChoix] = useState('')
  const [n, setN] = useState(12)
  const tous = terminale ? ressourcesDeClasse(vue.id).filter((r) => r.type === 'exam' && r.url) : []
  const matieresSujets = matieresDe(vue.id).filter((m) => tous.some((r) => r.matieres.includes(m.id)))
  const annales = tous.filter((r) => !matieresSujets.some((m) => m.id === choix) || r.matieres.includes(choix))
  const { donnees: tentatives, erreur } = useTentatives()
  const ouvertes = (tentatives ?? []).filter((t) => !t.fin && sujet(t.examen))
  const rendues = (tentatives ?? []).filter((t) => t.fin && t.classe === vue.id && sujet(t.examen))
  return (<>
    <EnTete titre="Examens" sous={terminale ? 'Entraînements et annales du bac' : 'Devoirs et compositions pour t’entraîner'}>
      <label className="champ exa-selecteur"><span>Classe affichée</span>
        <select className="saisie" value={vue.id} onChange={(e) => setParams(e.target.value === profil?.id ? {} : { classe: e.target.value }, { replace: true })}>
          {CLASSES.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
        </select>
      </label>
    </EnTete>
    <div className="pile-l">
      {erreur !== undefined && <Avis ton="erreur" icone="warning-circle">Les copies enregistrées sur ce téléphone n’ont pas pu être lues.</Avis>}
      {ouvertes.length > 0 && <section className="exa-bloc" aria-labelledby="exa-cours"><h2 id="exa-cours">En cours</h2>
        <ul className="lignes">{ouvertes.map((t) => <LigneOuverte key={t.id} t={t} s={sujet(t.examen)!} />)}</ul></section>}

      <section className="exa-bloc" aria-labelledby="exa-sujets"><h2 id="exa-sujets">{terminale ? 'Composer dans l’application' : 'Devoirs et compositions'}</h2>
        {matieresNotres.length > 1 && <label className="champ exa-selecteur"><span>Matière</span><select className="saisie" value={notre} onChange={(e) => { setNotre(e.target.value); setN2(8) }}><option value="">Toutes</option>{matieresNotres.map((m) => <option key={m}>{m}</option>)}</select></label>}
        {sujets.length ? <><ul className="exa-cartes">{affiches.slice(0, n2).map((s) => <li key={s.id}><article className="a-marge">
          <div className="marge"><strong>{etapes(s).length}</strong>questions</div>
          <div className="corps"><h3 className="titre-2l">{s.titre}</h3><p className="petit second">{s.type}, {s.matiere.toLowerCase()}</p><Demo />
            <Link className="btn" to={`/examens/${s.id}`} aria-label={`Voir le sujet : ${s.titre}`}>Voir le sujet</Link></div>
        </article></li>)}</ul>
          {affiches.length > n2 && <button type="button" className="btn" onClick={() => setN2(n2 + 8)}>Voir la suite, {affiches.length - n2} de plus</button>}</> : <Vide>{terminale ? `Pas encore de sujet à composer dans l’application pour ${vue.nom}.${annales.length ? ' Entraîne-toi avec les sujets du bac ci-dessous.' : ''}` : `Aucun devoir disponible pour ${vue.nom}. Tu peux afficher une autre classe avec le menu ci-dessus.`}</Vide>}
      </section>

      {terminale && <section className="exa-bloc" aria-labelledby="exa-annales"><div><h2 id="exa-annales">Sujets du bac</h2><p className="second petit">De vrais sujets, hébergés par d’autres sites. Une connexion est nécessaire.</p></div>
        {matieresSujets.length > 1 && <label className="champ exa-selecteur"><span>Matière</span><select className="saisie" value={choix} onChange={(e) => { setChoix(e.target.value); setN(12) }}><option value="">Toutes</option>{matieresSujets.map((m) => <option key={m.id} value={m.id}>{m.nom}</option>)}</select></label>}
        {annales.length ? <><ul className="exa-cartes">{annales.slice(0, n).map((r) => <Annale key={r.id} r={r} classe={vue.id} />)}</ul>
          {annales.length > n && <button type="button" className="btn" onClick={() => setN(n + 12)}>Voir la suite, {annales.length - n} de plus</button>}</> : <Vide>Aucun sujet recensé pour {vue.nom}.</Vide>}
        <Link to={`/examens/regles?classe=${vue.id}`}>Coefficients, durées et règles d’admission</Link>
      </section>}

      {rendues.length > 0 && <section className="exa-bloc" aria-labelledby="exa-hist"><h2 id="exa-hist">Copies rendues</h2>
        <ul className="lignes">{rendues.map((t) => { const s = sujet(t.examen)!; const revoir = Object.values(t.autoevaluation ?? {}).filter((v) => v === 'a_revoir').length; return (
          <li key={t.id} className="ligne"><Link to={`/examens/${t.examen}/resultat/${t.id}`}><Icone nom="clipboard-text" /><span className="txt"><strong>{s.titre}</strong><span>Rendue le {jour(t.fin!)}{t.autoevaluation ? `, ${pluriel(revoir, 'question')} à revoir` : ', à évaluer'}</span></span><Icone nom="caret-right" /></Link></li>) })}</ul></section>}
    </div>
  </>)
}

export function etatOuverte(t: Tentative, s: Sujet) {
  const n = etapes(s).filter((e) => aRepondu(t.reponses, e.question.id)).length
  const faites = `${pluriel(n, 'réponse')} sur ${etapes(s).length}`
  if (!t.echeance) return `Entraînement, ${faites}`
  if (ecoule(t.echeance, Date.now())) return `Temps écoulé, ${faites}`
  return `Reste ${duree(Math.max(1, Math.ceil(restant(t.echeance, Date.now()) / 60_000)))}, ${faites}`
}
const LigneOuverte = ({ t, s }: { t: Tentative; s: Sujet }) => (
  <li className="ligne"><Link to={`/examens/${s.id}/composer`}><Icone nom="note-pencil" /><span className="txt"><strong>Reprendre : {s.titre}</strong><span>{etatOuverte(t, s)}</span></span><Icone nom="caret-right" /></Link></li>
)

function Annale({ r, classe }: { r: Ressource; classe: string }) {
  const site = new URL(r.url!).hostname.replace(/^www\./, '')
  const mat = r.matieres.map(matiere).find((m) => m?.classe === classe)
  return (
    <li><article className="a-marge"><div className="marge">{r.annees ?? 'Années à vérifier'}</div>
      <div className="corps"><h3 className="titre-2l">{r.titre}</h3><p className="petit second">{[mat?.nom, r.auteur, r.pays && `programme : ${r.pays}`].filter(Boolean).join(', ')}</p>
        <p className="petit second">{{ oui: 'Corrigés proposés par le site', origine_non_verifiee: 'Corrigés d’origine non vérifiée', non: 'Corrigés non signalés' }[r.corrige]}</p>
        <ProvenanceRessource r={r} />
        <a className="btn" href={r.url} target="_blank" rel="noopener noreferrer" aria-label={`Ouvrir ${site} dans un nouvel onglet : ${r.titre}`}><Icone nom="arrow-square-out" />Ouvrir {site}</a>
        {r.urlCorrige && <a className="btn discret" href={r.urlCorrige} target="_blank" rel="noopener noreferrer" aria-label={`Voir le corrigé dans un nouvel onglet : ${r.titre}`}>Voir le corrigé</a>}</div>
    </article></li>
  )
}
