import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CLASSES, classe as trouver, pluriel } from '@/data'
import { useClasse } from '@/store/profil'
import type { Tentative } from '@/store/db'
import { Avis, EnTete, Icone, Rail, Vide } from '@/ui'
import { duree, ecoule, restant } from './chrono'
import { aRepondu, useTentatives } from './tentatives'
import { estBac, etapes, sujet, sujetsDe, type Sujet } from './sujets.demo'

export const Demo = () => <span className="prov at"><Icone nom="warning-circle" />Brouillon, à relire par un enseignant</span>
const jour = (ms: number) => new Date(ms).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

const hote = (u: string) => new URL(u).hostname.replace(/^www\./, '')
export const Origine = ({ s }: { s: Sujet }) => s.source ? <span className="prov"><Icone nom="info" /><span>Énoncé recopié depuis <a href={s.source.url} target="_blank" rel="noopener noreferrer">{hote(s.source.url)}</a>. Corrigé NekaLycee, à relire par un enseignant.</span></span> : null

export const CarteSujet = ({ s }: { s: Sujet }) => <li><article className="a-marge exa-carte">
  <div className="marge">{s.annee ? <strong>{s.annee}</strong> : <><strong>{etapes(s).length}</strong>questions</>}</div>
  <div className="corps"><p className="petit second">{s.matiere}</p><h3><Link to={`/examens/${s.id}`}>{s.titre}</Link></h3>
    <p className="petit second exa-plan">{s.exercices.map((e) => e.titre).join(', ')}</p>
    <p className="petit">{pluriel(etapes(s).length, 'question')}, corrigé compris</p>
    <Link className="btn" to={`/examens/${s.id}`} aria-label={`Ouvrir le sujet : ${s.titre}`}>Ouvrir le sujet</Link></div>
</article></li>

/** Alterne les matières, pour que le début du carrousel montre un peu de tout. */
export function alterner<T>(l: T[], cle: (x: T) => string): T[] {
  const g = new Map<string, T[]>()
  for (const x of l) g.set(cle(x), [...(g.get(cle(x)) ?? []), x])
  const t = [...g.values()]
  return Array.from({ length: Math.max(0, ...t.map((x) => x.length)) }, (_, i) => t.flatMap((x) => x[i] ?? [])).flat()
}

function RailSujets({ titre, sous, genre, liste, classe }: { titre: string; sous: string; genre: 'bac' | 'app'; liste: Sujet[]; classe: string }) {
  const [mat, setMat] = useState('')
  const matieres = [...new Set(liste.map((s) => s.matiere))].sort((a, b) => a.localeCompare(b, 'fr'))
  const choix = matieres.includes(mat) ? mat : ''
  const vus = choix ? liste.filter((s) => s.matiere === choix) : alterner(liste, (s) => s.matiere)
  return <div className="exa-rail">
    <Rail titre={titre} filtre={matieres.length > 1 && <label className="champ exa-selecteur"><span>Matière</span><select className="saisie" value={choix} onChange={(e) => setMat(e.target.value)}><option value="">Toutes</option>{matieres.map((m) => <option key={m}>{m}</option>)}</select></label>} sous={sous} quoi="Sujets" tout={{ vers: `/examens/tous?genre=${genre}&classe=${classe}${choix ? `&matiere=${encodeURIComponent(choix)}` : ''}`, texte: `Voir tout (${vus.length})` }}>{vus.slice(0, 12).map((s) => <CarteSujet key={s.id} s={s} />)}</Rail>
  </div>
}

export function Liste() {
  const profil = useClasse()
  const [params, setParams] = useSearchParams()
  const vue = trouver(params.get('classe')) ?? profil ?? CLASSES[0]
  const terminale = vue.niveau === 'TERM'
  const tous = sujetsDe(vue.id), bac = tous.filter(estBac).sort((a, b) => (b.annee ?? 0) - (a.annee ?? 0)), notres = tous.filter((s) => !estBac(s))
  const { donnees: tentatives, erreur } = useTentatives()
  const ouvertes = (tentatives ?? []).filter((t) => !t.fin && sujet(t.examen))
  const rendues = (tentatives ?? []).filter((t) => t.fin && t.classe === vue.id && sujet(t.examen))
  return (<>
    <EnTete titre="Examens" sous={terminale ? 'Sujets du bac et entraînements' : 'Devoirs et compositions pour t’entraîner'}>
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

      {terminale && (bac.length ? <RailSujets titre="Sujets du bac" sous="Les vrais énoncés, à lire et à composer ici" genre="bac" liste={bac} classe={vue.id} />
        : <section className="exa-bloc"><h2>Sujets du bac</h2><Vide action={<Link className="btn" to={`/examens/tous?genre=bac&classe=${vue.id}`}>Voir les sujets recensés</Link>}>Aucun sujet du bac n’est encore recopié pour {vue.nom}.</Vide></section>)}
      {notres.length ? <RailSujets titre={terminale ? 'Composer dans l’application' : 'Devoirs et compositions'} sous="Sujets originaux de NekaLycee, avec corrigé" genre="app" liste={notres} classe={vue.id} /> : <Vide>Aucun sujet à composer pour {vue.nom}.</Vide>}
      {terminale && <Link to={`/examens/regles?classe=${vue.id}`}>Coefficients, durées et règles d’admission</Link>}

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
