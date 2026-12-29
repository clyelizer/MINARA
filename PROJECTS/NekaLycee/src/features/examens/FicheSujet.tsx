import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { epreuvesDe } from '@/data'
import { useClasse } from '@/store/profil'
import { Avis, Chargement, EnTete, Icone, Vide } from '@/ui'
import { duree } from './chrono'
import { Demo, etatOuverte, Origine } from './Liste'
import { chargerSujet, etapes, sujet } from './sujets.demo'
import { commencer, useTentatives } from './tentatives'

const DUREES = [30, 45, 60, 90, 120, 180, 240]

export function Introuvable() {
  return <><EnTete titre="Sujet introuvable" retour={{ vers: '/examens', texte: 'Examens' }} /><Vide action={<Link className="btn" to="/examens">Voir les sujets</Link>}>Ce sujet n’existe pas ou n’est plus disponible.</Vide></>
}

export function FicheSujet() {
  const { id } = useParams()
  const s = sujet(id)
  useEffect(() => { if (id) void chargerSujet(id).catch(() => {}) }, [id]) // le texte est gardé pour la suite, même hors connexion
  const profil = useClasse()
  const aller = useNavigate()
  const { donnees, erreur } = useTentatives()
  const [chrono, setChrono] = useState(false)
  const [minutes, setMinutes] = useState(60)
  const [echec, setEchec] = useState(false)
  if (!s) return <Introuvable />
  const laClasse = profil && s.classes.includes(profil.id) ? profil.id : s.classes[0]
  const coef = epreuvesDe(laClasse).find((e) => e.epreuve === s.matiere)?.coefficient
  const ouverte = donnees?.find((t) => t.examen === s.id && !t.fin)
  const demarrer = async () => {
    try {
      await commencer(s.id, laClasse, chrono ? minutes : undefined)
      aller(`/examens/${s.id}/composer`)
    } catch { setEchec(true) }
  }
  return (<>
    <EnTete titre={s.titre} sous={`${s.type}, ${s.matiere.toLowerCase()}`} retour={{ vers: '/examens', texte: 'Examens' }} />
    <div className="exa-fiche">
      <div className="pile">{s.source ? <Origine s={s} /> : <Demo />}<div><Link className="btn" to={`/examens/${s.id}/lire`}><Icone nom="book-open" />Lire le sujet et le corrigé</Link></div>
        <dl className="exa-faits">
          <div><dt>Contenu</dt><dd>{s.exercices.length} exercices, {etapes(s).length} questions</dd></div>
          <div><dt>Durée</dt><dd>Au choix</dd></div>
          <div><dt>Coefficient au bac</dt><dd>{coef ? <>{coef} <Link to={`/examens/regles?classe=${laClasse}`}>selon le texte de 2014, à confirmer</Link></> : 'Sans objet'}</dd></div>
          <div><dt>Corrigé</dt><dd>Sous chaque question en lecture, ou après la remise de ta copie</dd></div>
        </dl>
        <ol className="lignes">{s.exercices.map((e, i) => <li key={e.id} style={{ padding: '10px 14px' }}>{!s.source && <span className="second">Exercice {i + 1} </span>}<strong>{e.titre}</strong></li>)}</ol>
      </div>
      {(echec || erreur !== undefined) && <Avis ton="erreur" icone="warning-circle">Le stockage de ce téléphone n’est pas accessible. Sans lui, tes réponses ne peuvent pas être conservées. Quitte la navigation privée ou libère de la place, puis réessaie.</Avis>}
      {!donnees && erreur === undefined ? <Chargement n={2} /> : ouverte ? <section className="pile" aria-labelledby="exa-rep"><h2 id="exa-rep">Copie en cours</h2>
        <p>{etatOuverte(ouverte, s)}.{ouverte.echeance ? ' Le temps continue de s’écouler, même quand tu quittes l’épreuve.' : ''}</p>
        <div><Link className="btn principal" to={`/examens/${s.id}/composer`}>Reprendre ma copie</Link></div></section>
        : <form className="pile" onSubmit={(e) => { e.preventDefault(); void demarrer() }}>
          <fieldset className="pile"><legend style={{ marginBlockEnd: 12 }}><h2>Comment veux-tu travailler ?</h2></legend>
            <label className="choix"><input type="radio" name="mode" checked={!chrono} onChange={() => setChrono(false)} /><span><strong>Entraînement</strong><small>Sans limite de temps. Tu peux quitter et reprendre.</small></span></label>
            <label className="choix"><input type="radio" name="mode" checked={chrono} onChange={() => setChrono(true)} /><span><strong>Chronométré</strong><small>La copie est rendue automatiquement à la fin du temps.</small></span></label>
          </fieldset>
          {chrono && <label className="champ exa-selecteur"><span>Durée au choix</span><select className="saisie" value={minutes} onChange={(e) => setMinutes(+e.target.value)}>{DUREES.map((d) => <option key={d} value={d}>{duree(d)}</option>)}</select></label>}
          <div><button className="btn principal"><Icone nom="play" />Commencer</button></div>
          <p className="petit second">Tes réponses sont enregistrées sur ce téléphone, même sans connexion.</p>
        </form>}
    </div>
  </>)
}
