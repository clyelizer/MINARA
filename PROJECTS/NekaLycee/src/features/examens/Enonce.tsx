import { Fragment } from 'react'
import { FormuleBloc, Texte } from '@/ui/Texte'
import type { Exercice } from './sujets.demo'

/** Un retour à la ligne dans l'énoncé ouvre un nouveau paragraphe. */
export const Paragraphes = ({ t, className }: { t: string; className?: string }) => <>{t.split('\n').filter((x) => x.trim()).map((x, i) => <p key={i} className={className}><Texte>{x}</Texte></p>)}</>

export function CorpsExercice({ e }: { e: Pick<Exercice, 'enonce' | 'formule' | 'figures' | 'tableaux'> }) {
  return <><Paragraphes t={e.enonce} />{e.formule && <FormuleBloc tex={e.formule} />}
    {e.tableaux?.map((t, k) => <div key={k} className="tableau" tabIndex={0} role="group" aria-label="Tableau"><table><thead><tr>{t.entetes.map((x, i) => <th key={i} scope="col">{x && <Texte>{x}</Texte>}</th>)}</tr></thead><tbody>{t.lignes.map((l, i) => <tr key={i}>{l.map((x, j) => <Fragment key={j}>{j ? <td>{x && <Texte>{x}</Texte>}</td> : <th scope="row">{x && <Texte>{x}</Texte>}</th>}</Fragment>)}</tr>)}</tbody></table></div>)}
    {e.figures?.map((f) => <figure key={f.src} className="exa-figure"><img src={`${import.meta.env.BASE_URL}${f.src}`} alt={f.alt} loading="lazy" /></figure>)}</>
}
