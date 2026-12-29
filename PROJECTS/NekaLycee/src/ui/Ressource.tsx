import { Link } from 'react-router-dom'
import { TYPES, type Ressource } from '@/data'
import { basculerFavori, useFavoris } from '@/store/eleve'
import { Icone, ProvenanceRessource } from '.'

const hote = (u: string) => new URL(u).hostname.replace(/^www\./, '')
const ACCES = { free: 'Gratuit', freemium: 'Gratuit en partie', account_required: 'Compte requis', unknown: 'Accès à vérifier' }

export function BoutonFavori({ r, court }: { r: Ressource; court?: boolean }) {
  const { donnees } = useFavoris()
  const oui = donnees?.some((f) => f.ressource === r.id) ?? false
  return <button type="button" className={`btn ${court ? 'carre' : ''}`} aria-pressed={oui} aria-label={`${oui ? 'Retirer des favoris' : 'Ajouter aux favoris'} : ${r.titre}`} onClick={() => void basculerFavori(r.id)}><Icone nom="bookmark-simple" plein={oui} />{!court && (oui ? 'Enregistré' : 'Enregistrer')}</button>
}
/** Ouvre le contenu interne, ou annonce le site externe avant le clic. */
export const Ouvrir = ({ r, principal }: { r: Ressource; principal?: boolean }) => r.url
  ? <a className={`btn ${principal ? 'principal' : ''}`} href={r.url} target="_blank" rel="noopener noreferrer"><Icone nom={r.type === 'video' ? 'play' : 'arrow-square-out'} />{r.type === 'video' && /youtu/.test(r.url) ? 'Regarder sur YouTube' : `Ouvrir sur ${hote(r.url)}`}</a>
  : <Link className={`btn ${principal ? 'principal' : ''}`} to={`/bibliotheque/lire/${r.interne}`}><Icone nom="book-open" />Lire</Link>

export function CarteRessource({ r, telecharge }: { r: Ressource; telecharge?: boolean }) {
  return (
    <article className="a-marge">
      <div className="marge">{r.type === 'platform' ? 'Site' : r.annees && /^\d{4}$/.test(r.annees) ? <strong>{r.annees}</strong> : TYPES[r.type].split(' ')[0]}</div>
      <div className="corps">
        <h3 className="titre-2l"><Link to={`/bibliotheque/${r.id}`} style={{ color: 'inherit', textDecoration: 'none' }}>{r.titre}</Link></h3>
        <p className="petit second">{[r.auteur, r.pays && `programme : ${r.pays}`, r.langue && `en ${(LANGUES[r.langue] ?? r.langue).toLowerCase()}`, r.duree, r.annees && !/^\d{4}$/.test(r.annees) ? r.annees : null, ACCES[r.acces].toLowerCase()].filter(Boolean).join(', ')}</p>
        <ProvenanceRessource r={r} />
        {telecharge && <span className="prov ok"><Icone nom="check-circle" />Disponible sans connexion</span>}
        <div className="rangee serree"><Ouvrir r={r} />{r.urlCorrige && <a className="btn discret" href={r.urlCorrige} target="_blank" rel="noopener noreferrer" aria-label={`Voir le corrigé dans un nouvel onglet : ${r.titre}`}>Corrigé</a>}<BoutonFavori r={r} court /></div>
      </div>
    </article>
  )
}
export const LANGUES: Record<string, string> = { ar: 'Arabe', en: 'Anglais', bm: 'Bambara' }
export { ACCES, hote }
