import type { Exercice } from '@/data/documents'
import { Markdown, type Images } from './Markdown'

/** Le titre n'est répété que s'il n'est pas déjà la première ligne du texte. */
const simple = (t: string) => t.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '')
export const titreUtile = (e: Pick<Exercice, 'titre' | 'markdown'>) => !simple(e.markdown.slice(0, 200)).startsWith(simple(e.titre).slice(0, 40))
export const Solution = ({ e, ...x }: { e: Exercice } & Images) => e.solution ? <details className="exa-voir"><summary>Voir le corrigé</summary><Markdown {...x}>{e.solution}</Markdown></details> : <p className="petit second">Corrigé à venir</p>
export function ExerciceLu({ e, n, ...x }: { e: Exercice; n: number } & Images) {
  return <section className="exa-copie md-exercice" id={`ex-${e.id}`} aria-labelledby={`t${e.id}`}><h2 id={`t${e.id}`} className={titreUtile(e) ? undefined : 'sr'}>{e.titre || `Exercice ${n}`}</h2><Markdown {...x}>{e.markdown}</Markdown><Solution e={e} {...x} /></section>
}
