import { Link } from 'react-router-dom'
import { GENRES } from '@/data/documents'
import { ExerciceLu } from '@/ui/Exercice'
import { EnTete, Icone } from '@/ui'
import { Markdown } from '@/ui/Markdown'
import { AvecTexte } from './AvecTexte'
import { Origine } from './Liste'
import { nomMatiere } from './sujets'

/** Le sujet complet sur une page. */
export const Lire = () => <AvecTexte>{(s) => <>
  <EnTete titre={s.titre} sous={`${GENRES[s.genre]}, ${nomMatiere(s).toLowerCase()}`} retour={{ vers: `/examens/${s.id}`, texte: 'Fiche du sujet' }} />
  <div className="pile-l exa-lire"><div className="pile"><Origine s={s} />{s.consignes && <Markdown images={s.images}>{s.consignes}</Markdown>}</div>
    {s.exercices.map((x, i) => <ExerciceLu key={x.id} e={x} n={i + 1} images={s.images} />)}
    <div><Link className="btn principal" to={`/examens/${s.id}`}><Icone nom="play" />Composer ce sujet</Link></div></div></>}</AvecTexte>
