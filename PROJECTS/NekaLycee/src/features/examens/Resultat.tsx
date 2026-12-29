import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Avis, Chargement, EnTete, Icone, Vide } from '@/ui'
import { Texte } from '@/ui/Texte'
import { CorpsExercice, Paragraphes } from './Enonce'
import { AvecTexte } from './AvecTexte'
import { etapes, type Sujet } from './sujets.demo'
import { cleFeuille, evaluer, useTentative } from './tentatives'

export const Resultat = () => <AvecTexte>{(s) => <Corrige key={s.id} s={s} />}</AvecTexte>
function Corrige({ s }: { s: Sujet }) {
  const { tentative } = useParams()
  const { donnees: t, erreur } = useTentative(tentative)
  const [echec, setEchec] = useState(false)
  const retour = { vers: '/examens', texte: 'Examens' }
  if (erreur !== undefined) return <><EnTete titre="Ta copie" retour={retour} /><Avis ton="erreur" icone="warning-circle">Cette copie n’a pas pu être lue sur ce téléphone.</Avis></>
  if (t === undefined) return <Chargement />
  if (!t || t.examen !== s.id) return <><EnTete titre="Copie introuvable" retour={retour} /><Vide action={<Link className="btn" to={`/examens/${s.id}`}>Voir le sujet</Link>}>Cette copie n’est pas enregistrée sur ce téléphone.</Vide></>
  if (!t.fin) return <><EnTete titre={s.titre} retour={retour} /><Vide action={<Link className="btn principal" to={`/examens/${s.id}/composer`}>Reprendre ma copie</Link>}>Le corrigé s’ouvre après la remise de ta copie.</Vide></>
  const evals = t.autoevaluation ?? {}, v = Object.values(evals), total = etapes(s).length
  const acquis = v.filter((x) => x === 'acquis').length
  const noter = (q: string, x: 'acquis' | 'a_revoir') => evaluer(t.id, q, x).then(() => setEchec(false), () => setEchec(true))
  return (<>
    <EnTete titre="Ta copie et le corrigé" sous={s.titre} retour={retour} />
    <div className="pile-l" style={{ maxInlineSize: 800 }}>
      <div className="pile">
        {t.echeance !== undefined && t.fin >= t.echeance && <Avis icone="clock">Le temps était écoulé : ta copie a été rendue automatiquement, avec toutes tes réponses enregistrées.</Avis>}
        <Avis icone="warning-circle" ton="at">Ce corrigé est un brouillon : aucun enseignant ne l’a encore relu. Si un résultat te surprend, demande à ton professeur.</Avis>
        <p className="lecture">Compare chaque réponse au corrigé, puis indique ce qui est acquis. Aucune note n’est calculée : ce sujet n’a pas de barème vérifié.</p>
        <p role="status"><strong>{acquis} acquis, {v.length - acquis} à revoir, {total - v.length} à évaluer</strong></p>
        {echec && <Avis ton="erreur" icone="warning-circle">Ton choix n’a pas pu être enregistré. Réessaie.</Avis>}
      </div>
      {s.exercices.map((x, i) => <section key={x.id} className="exa-copie" aria-labelledby={`r${x.id}`}>
        <h2 id={`r${x.id}`}>{s.source ? x.titre : `Exercice ${i + 1} : ${x.titre}`}</h2><CorpsExercice e={x} />
        {x.questions.map((q, j) => { const nom = `exercice ${i + 1}, question ${j + 1}`; return (
          <article key={q.id} className="a-marge"><div className="marge">Question<strong>{j + 1}</strong></div><div className="corps">
            <h3 className="sr">Question {j + 1}</h3><Paragraphes t={q.enonce} />
            <div><h4>Ta réponse</h4>{t.reponses[q.id]?.trim() ? <p className="texte-eleve">{t.reponses[q.id]}</p> : !t.reponses[cleFeuille(q.id)] && <p>Aucune réponse saisie.</p>}{t.reponses[cleFeuille(q.id)] && <p className="second">Répondu sur ta feuille.</p>}</div>
            <div><h4>Corrigé</h4><div className="exa-corrige">{q.corrige.map((c, k) => <p key={k}><Texte>{c}</Texte></p>)}</div></div>
            <div className="exa-eval" role="group" aria-label={`Autoévaluation, ${nom}`}>
              <button type="button" className="btn" aria-pressed={evals[q.id] === 'acquis'} onClick={() => void noter(q.id, 'acquis')}><Icone nom="check" />Acquis</button>
              <button type="button" className="btn" aria-pressed={evals[q.id] === 'a_revoir'} onClick={() => void noter(q.id, 'a_revoir')}><Icone nom="arrow-clockwise" />À revoir</button>
            </div></div></article>) })}
      </section>)}
      <div><Link className="btn" to={`/examens/${s.id}`}>Refaire ce sujet</Link></div>
    </div>
  </>)
}
