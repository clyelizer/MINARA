import { Link } from 'react-router-dom'
import { EnTete, Icone } from '@/ui'
import { Texte } from '@/ui/Texte'
import { AvecTexte } from './AvecTexte'
import { CorpsExercice, Paragraphes } from './Enonce'
import { Demo, Origine } from './Liste'

/** Le sujet complet sur une page, avec un corrigé à ouvrir sous chaque question. */
export const Lire = () => <AvecTexte>{(s) => <>
  <EnTete titre={s.titre} sous={`${s.type}, ${s.matiere.toLowerCase()}`} retour={{ vers: `/examens/${s.id}`, texte: 'Fiche du sujet' }} />
  <div className="pile-l exa-lire"><div className="pile">{s.source ? <Origine s={s} /> : <Demo />}
    {s.consignes?.map((c) => <p key={c}><Texte>{c}</Texte></p>)}</div>
    {s.exercices.map((x, i) => <section key={x.id} className="exa-copie" aria-labelledby={`l${x.id}`}><h2 id={`l${x.id}`}>{s.source ? x.titre : `Exercice ${i + 1} : ${x.titre}`}</h2><CorpsExercice e={x} />
      {x.questions.map((q, j) => <article key={q.id} className="a-marge"><div className="marge">Question<strong>{j + 1}</strong></div><div className="corps"><Paragraphes t={q.enonce} />
        <details className="exa-voir"><summary>Voir le corrigé</summary><div className="exa-corrige">{q.corrige.map((c, k) => <p key={k}><Texte>{c}</Texte></p>)}</div></details></div></article>)}</section>)}
    <div><Link className="btn principal" to={`/examens/${s.id}`}><Icone nom="play" />Composer ce sujet</Link></div></div></>}</AvecTexte>
