import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Avis, Chargement, EnTete, Icone, Vide } from '@/ui'
import type { Document as Sujet } from '@/data/documents'
import { titreUtile } from '@/ui/Exercice'
import { Markdown } from '@/ui/Markdown'
import { AvecTexte } from './AvecTexte'
import { memeSujet } from './sujets'
import { cleFeuille, evaluer, useTentative } from './tentatives'

export const Resultat = () => <AvecTexte>{(s) => <Corrige key={s.id} s={s} />}</AvecTexte>
function Corrige({ s }: { s: Sujet }) {
  const { tentative } = useParams()
  const { donnees: t, erreur } = useTentative(tentative)
  const [echec, setEchec] = useState(false)
  const retour = { vers: '/examens', texte: 'Examens' }
  if (erreur !== undefined) return <><EnTete titre="Ta copie" retour={retour} /><Avis ton="erreur" icone="warning-circle">Cette copie n’a pas pu être lue sur ce téléphone.</Avis></>
  if (t === undefined) return <Chargement />
  if (!t || !memeSujet(t.examen, s)) return <><EnTete titre="Copie introuvable" retour={retour} /><Vide action={<Link className="btn" to={`/examens/${s.id}`}>Voir le sujet</Link>}>Cette copie n’est pas enregistrée sur ce téléphone.</Vide></>
  if (!t.fin) return <><EnTete titre={s.titre} retour={retour} /><Vide action={<Link className="btn principal" to={`/examens/${s.id}/composer`}>Reprendre ma copie</Link>}>Ta copie n’est pas encore rendue.</Vide></>
  const evals = t.autoevaluation ?? {}, v = Object.values(evals), total = s.exercices.length, corrige = s.exercices.some((e) => e.corrige)
  // Réponses données question par question dans une ancienne version de l'application.
  const connues = new Set(s.exercices.flatMap((e) => [e.id, cleFeuille(e.id)])), anciennes = Object.entries(t.reponses).filter(([k, r]) => !connues.has(k) && r.trim() && !k.endsWith(':feuille'))
  const acquis = v.filter((x) => x === 'acquis').length
  const noter = (q: string, x: 'acquis' | 'a_revoir') => evaluer(t.id, q, x).then(() => setEchec(false), () => setEchec(true))
  return (<>
    <EnTete titre={corrige ? 'Ta copie et le corrigé' : 'Ta copie'} sous={s.titre} retour={retour} />
    <div className="pile-l" style={{ maxInlineSize: 800 }}>
      <div className="pile">
        {t.echeance !== undefined && t.fin >= t.echeance && <Avis icone="clock">Le temps était écoulé : ta copie a été rendue automatiquement, avec toutes tes réponses enregistrées.</Avis>}
        <p className="lecture">{corrige ? 'Compare chaque réponse au corrigé, puis indique ce qui est acquis.' : 'Le corrigé de ce sujet n’est pas encore disponible. Relis ta copie, seul ou avec ton professeur, puis indique ce qui est acquis.'} Aucune note n’est calculée.</p>
        <p role="status"><strong>{acquis} acquis, {v.length - acquis} à revoir, {total - v.length} à évaluer</strong></p>
        {echec && <Avis ton="erreur" icone="warning-circle">Ton choix n’a pas pu être enregistré. Réessaie.</Avis>}
      </div>
      {s.exercices.map((q, i) => { const nom = `exercice ${i + 1}`; return <section key={q.id} className="exa-copie" aria-labelledby={`r${q.id}`}>
        <h2 id={`r${q.id}`} className={titreUtile(q) ? undefined : 'sr'}>{q.titre}</h2><Markdown images={s.images}>{q.markdown}</Markdown>
        <article className="a-marge"><div className="marge">Exercice<strong>{i + 1}</strong></div><div className="corps">
          <div><h3>Ta réponse</h3>{t.reponses[q.id]?.trim() ? <p className="texte-eleve">{t.reponses[q.id]}</p> : !t.reponses[cleFeuille(q.id)] && <p>Aucune réponse saisie.</p>}{t.reponses[cleFeuille(q.id)] && <p className="second">Répondu sur ta feuille.</p>}</div>
          {q.solution ? <div><h3>Corrigé</h3><div className="exa-corrige"><Markdown images={s.images}>{q.solution}</Markdown></div></div> : <p className="petit second">Corrigé à venir</p>}
          <div className="exa-eval" role="group" aria-label={`Autoévaluation, ${nom}`}>
            <button type="button" className="btn" aria-pressed={evals[q.id] === 'acquis'} onClick={() => void noter(q.id, 'acquis')}><Icone nom="check" />Acquis</button>
            <button type="button" className="btn" aria-pressed={evals[q.id] === 'a_revoir'} onClick={() => void noter(q.id, 'a_revoir')}><Icone nom="arrow-clockwise" />À revoir</button>
          </div></div></article></section> })}
      {anciennes.length > 0 && <section className="pile"><h2>Tes réponses, question par question</h2>{anciennes.map(([k, r]) => <p key={k} className="texte-eleve"><strong>{k.replace(/^e(\d+)q(\d+)$/, 'Exercice $1, question $2')}</strong>{'\n'}{r}</p>)}</section>}
      <div><Link className="btn" to={`/examens/${s.id}`}>Refaire ce sujet</Link></div>
    </div>
  </>)
}
