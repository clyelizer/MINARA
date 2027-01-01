import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { chapitre, matiere, pluriel, type QuizRef } from '@/data'
import { lireQuestion } from '@/data/documents'
import { useDocument } from '@/store/contenus'
import { noter, useSuivis, type SuiviQuiz } from '@/store/quiz'
import { useClasse } from '@/store/profil'
import { Avis, Chargement, EnTete, Icone, Vide } from '@/ui'
import { Markdown } from '@/ui/Markdown'

export const dateCourte = (ms: number) => new Date(ms).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })

export function ListeQuiz({ liste }: { liste: QuizRef[] }) {
  const { donnees } = useSuivis()
  return <ul className="lignes">{liste.map((q) => { const s = donnees?.get(q.id); return (
    <li key={q.id} className="ligne"><Link to={`/cours/quiz/${q.id}`}><Icone nom={s ? 'check-circle' : 'exam'} /><span className="txt"><strong>{q.titre}</strong><span>{pluriel(q.questions, 'question')}{s ? `, dernier résultat ${s.bons} sur ${s.total}` : ', corrigées tout de suite'}</span></span><Icone nom="caret-right" /></Link></li>) })}</ul>
}

export function PageQuiz() {
  const { quiz: id } = useParams()
  return <Partie key={id} id={id} />
}
function Partie({ id }: { id?: string }) {
  const q = useDocument(id), mienne = useClasse()
  const questions = useMemo(() => (q && q !== 'erreur' ? q.exercices.flatMap((e) => { const x = lireQuestion(e.markdown); return x ? [{ ...x, explication: e.solution }] : [] }) : []), [q])
  const [i, setI] = useState(0)
  const [choix, setChoix] = useState<number | null>(null)
  const [bons, setBons] = useState(0)
  const [suivi, setSuivi] = useState<SuiviQuiz | null>(null)
  const [echec, setEchec] = useState(false)
  const question = useRef<HTMLDivElement>(null)
  useEffect(() => { if (i > 0) question.current?.focus() }, [i])
  if (q === undefined) return <Chargement n={2} />
  if (q === 'erreur') return <><EnTete titre="Quiz non chargé" retour={{ vers: '/cours', texte: 'Mes cours' }} /><Vide>Ce quiz n’est pas encore sur ton appareil. Connecte-toi à Internet pour l’ouvrir une première fois.</Vide></>
  const m = q && matiere(q.matieres.find((x) => x.startsWith(`${mienne?.id}-`)) ?? q.matieres[0])
  if (!q || !m || q.genre !== 'quiz') return <><EnTete titre="Quiz introuvable" retour={{ vers: '/cours', texte: 'Mes cours' }} /><Vide>Ce quiz n’existe pas ou n’est plus disponible.</Vide></>
  const ch = chapitre(q.chapitres[0]), retour = ch ? { vers: `/cours/chapitre/${ch.chapitre.id}`, texte: ch.chapitre.titre } : { vers: `/cours/${m.id}`, texte: m.nom }
  const tete = <EnTete titre={q.titre} sous={m.nom} retour={retour} />, total = questions.length
  if (!total) return <>{tete}<Vide>Ce quiz n’a pas encore de question à choix.</Vide></>
  const recommencer = () => { setI(0); setChoix(null); setBons(0); setSuivi(null) }
  if (suivi) return <>{tete}<div className="pile-l lecture" role="status">
    <section className="a-marge"><div className="marge"><strong>{suivi.bons}</strong>sur {suivi.total}</div><div className="corps"><h2>{suivi.bons / suivi.total >= 0.8 ? 'C’est acquis pour aujourd’hui' : 'À retravailler'}</h2>
      <p>Prochaine révision le {dateCourte(suivi.prochaine)}. Elle apparaîtra sur ton accueil.</p>
      <div className="rangee"><button type="button" className="btn principal" onClick={recommencer}>Refaire le quiz</button><Link className="btn" to={retour.vers}>Revenir au cours</Link></div></div></section></div></>
  const x = questions[i], T = ({ children }: { children: string }) => <Markdown images={q.images}>{children}</Markdown>
  const suivante = () => {
    if (i + 1 < total) { setI(i + 1); setChoix(null); return }
    noter(q.id, bons, total).then(setSuivi, () => setEchec(true))
  }
  return <>{tete}<div className="pile-l lecture">
    <section className="pile" aria-labelledby="qq"><p className="second petit">Question {i + 1} sur {total}</p><div id="qq" ref={question} tabIndex={-1} style={{ outline: 'none', fontWeight: 600 }}>{T({ children: x.q })}</div>
      <div className="pile" role="group" aria-label="Réponses">{x.choix.map((t, k) => {
        const juste = choix !== null && k === x.bonne, faux = choix === k && k !== x.bonne
        return <button key={k} type="button" className="choix quiz-choix" data-etat={juste ? 'juste' : faux ? 'faux' : undefined} disabled={choix !== null} onClick={() => { setChoix(k); if (k === x.bonne) setBons(bons + 1) }}>
          <span>{T({ children: t })}</span>{juste && <strong className="petit">Bonne réponse</strong>}{faux && <strong className="petit">Ta réponse</strong>}</button>
      })}</div>
      <div role="status">{choix !== null && <div className="retenir"><strong>{choix === x.bonne ? 'Exact' : 'Pas tout à fait'}</strong>{x.explication ? T({ children: x.explication }) : <p>La bonne réponse est indiquée ci-dessus.</p>}</div>}</div>
      {echec && <Avis ton="erreur">Ton résultat n’a pas pu être enregistré sur cet appareil.</Avis>}
      {choix !== null && <div><button type="button" className="btn principal" onClick={suivante}>{i + 1 < total ? 'Question suivante' : 'Voir mon résultat'}</button></div>}
    </section></div></>
}
