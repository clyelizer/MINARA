import { useSearchParams } from 'react-router-dom'
import { CLASSES, classe as trouver, epreuvesDe, TEXTE_BAC } from '@/data'
import { useClasse } from '@/store/profil'
import { Avis, EnTete, Icone } from '@/ui'

const TERMINALES = CLASSES.filter((c) => c.niveau === 'TERM')

/** Épreuves, coefficients et admission : uniquement ce qui a été lu dans l'arrêté 2014-1385. */
export function Regles() {
  const profil = useClasse()
  const [params, setParams] = useSearchParams()
  const vue = TERMINALES.find((c) => c.id === (params.get('classe') ?? profil?.id)) ?? trouver('TERM-TSE')!
  const epreuves = epreuvesDe(vue.id)
  const total = epreuves.reduce((s, e) => s + e.coefficient, 0)
  return <><EnTete titre="Règles du bac" sous="Épreuves, coefficients et admission" retour={{ vers: '/examens', texte: 'Examens' }} />
    <div className="pile-l lecture">
      <Avis ton="at" icone="warning-circle">{TEXTE_BAC.reserve}. Demande à ton lycée si un texte plus récent s’applique.</Avis>
      <section className="pile" aria-labelledby="reg-ep"><h2 id="reg-ep">Épreuves écrites</h2>
        <label className="champ exa-selecteur"><span>Série</span><select className="saisie" value={vue.id} onChange={(e) => setParams({ classe: e.target.value }, { replace: true })}>{TERMINALES.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select></label>
        <table className="exa-table"><caption className="sr">Épreuves de {vue.nom}</caption><thead><tr><th scope="col">Épreuve</th><th scope="col">Coef.</th><th scope="col">Durée</th></tr></thead>
          <tbody>{epreuves.map((e) => <tr key={e.epreuve}><th scope="row">{e.epreuve}</th><td>{e.coefficient}</td><td>{e.minutes / 60} h</td></tr>)}</tbody>
          <tfoot><tr><th scope="row">Total</th><td>{total}</td><td>{epreuves.reduce((s, e) => s + e.minutes, 0) / 60} h</td></tr></tfoot></table>
      </section>
      <section className="pile"><h2>Admission</h2><ul className="puces">
        <li>Avec 10 sur 20 de moyenne ou plus à l’examen, tu es admis.</li>
        <li>Entre 9 et 9,99, un candidat régulier peut être admis en comptant aussi l’année : trois fois la moyenne de l’examen, plus la moyenne annuelle de classe, le tout divisé par quatre.</li></ul></section>
      <section className="pile"><h2>Mentions</h2><ul className="puces"><li>Passable : de 10 à moins de 12</li><li>Assez bien : de 12 à moins de 14</li><li>Bien : de 14 à moins de 16</li><li>Très bien : de 16 à moins de 18</li><li>Excellent : 18 et plus</li></ul></section>
      <section className="pile"><h2>Source</h2><p>{TEXTE_BAC.titre}, pages {TEXTE_BAC.pages}. Page lue le {new Date(TEXTE_BAC.controle).toLocaleDateString('fr-FR', { dateStyle: 'long' })}.</p>
        <div><a className="btn" href={TEXTE_BAC.url} target="_blank" rel="noopener noreferrer"><Icone nom="arrow-square-out" />Ouvrir le Journal officiel</a></div></section>
    </div></>
}
