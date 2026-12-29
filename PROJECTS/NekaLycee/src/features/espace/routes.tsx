import { useState } from 'react'
import { Link } from 'react-router-dom'
import { chapitre, chapitresDe, classe, matieresDe, pluriel, ressource } from '@/data'
import { supprimerNote, useFavoris, useNotes, useTravailles } from '@/store/eleve'
import { useClasse } from '@/store/profil'
import { Chargement, EnTete, Icone, Onglets, Vide } from '@/ui'
import { CarteRessource } from '@/ui/Ressource'
import { LigneClasse } from './LigneClasse'

type Id = 'progression' | 'notes' | 'favoris'
export default function Espace() {
  const c = useClasse()!
  const [o, setO] = useState<Id>('progression')
  const { donnees: faits } = useTravailles(); const { donnees: notes } = useNotes(); const { donnees: favoris } = useFavoris()
  const [aSupprimer, setASupprimer] = useState<string | null>(null)
  if (!faits || !notes || !favoris) return <><EnTete titre="Mon espace" /><Chargement /></>
  const avec = matieresDe(c.id).filter((m) => m.modules.length)
  const rang = (id: string) => (id === c.id ? 0 : 1)
  const notesTriees = [...notes].sort((a, b) => rang(a.classe) - rang(b.classe) || b.modifie - a.modifie)
  return <><EnTete titre="Mon espace" sous="Tout est enregistré sur cet appareil." /><div className="pile-l"><LigneClasse />
    <div><Onglets nom="Mon espace" actif={o} choisir={setO} onglets={[{ id: 'progression', texte: 'Progression' }, { id: 'notes', texte: `Notes ${notes.length}` }, { id: 'favoris', texte: `Favoris ${favoris.length}` }]}>
      {o === 'progression' && (avec.length ? <ul className="lignes">{avec.map((m) => {
        const ch = chapitresDe(m); const n = ch.filter((x) => faits.has(x.id))
        return <li key={m.id} className="ligne"><Link to={`/cours/${m.id}`}><span className="txt"><strong>{m.nom}</strong><span>{n.length ? `${pluriel(n.length, 'chapitre travaillé', 'chapitres travaillés')} : ${n.slice(-2).map((x) => x.titre).join(', ')}${n.length > 2 ? '…' : ''}` : 'Aucun chapitre travaillé pour l’instant'}</span></span><Icone nom="caret-right" /></Link></li>
      })}</ul> : <Vide action={<Link className="btn" to="/cours">Voir mes cours</Link>}>Les chapitres de {c.nom} ne sont pas encore recensés.</Vide>)}
      {o === 'notes' && (notesTriees.length ? <ul className="pile">{notesTriees.map((n) => {
        const lieu = chapitre(n.chapitre); const r = ressource(n.ressource); const vers = lieu ? `/cours/chapitre/${n.chapitre}` : r?.interne ? `/bibliotheque/lire/${r.interne}` : `/bibliotheque/${n.ressource}`
        return <li key={n.id} className="a-marge"><div className="marge">{classe(n.classe)?.court}</div><div className="corps"><h3><Link to={vers}>{lieu?.chapitre.titre ?? r?.titre ?? 'Document retiré'}</Link></h3><p style={{ whiteSpace: 'pre-wrap' }}>{n.texte}</p>
          <div className="rangee"><span className="petit second">{new Date(n.modifie).toLocaleDateString('fr-FR', { dateStyle: 'medium' })}</span>{aSupprimer === n.id ? <><button className="btn danger" onClick={() => void supprimerNote(n.id)}>Supprimer cette note</button><button className="btn" onClick={() => setASupprimer(null)}>Garder</button></> : <button className="btn discret" onClick={() => setASupprimer(n.id)}><Icone nom="trash" />Supprimer</button>}</div></div></li>
      })}</ul> : <Vide action={<Link className="btn" to="/cours">Ouvrir un chapitre</Link>}>Tu n’as pas encore de note. Tu peux en écrire dans chaque chapitre.</Vide>)}
      {o === 'favoris' && (favoris.length ? <div className="pile">{favoris.map((f) => { const r = ressource(f.ressource); return r && <CarteRessource key={r.id} r={r} /> })}</div> : <Vide action={<Link className="btn" to="/bibliotheque">Ouvrir la bibliothèque</Link>}>Aucun favori. Appuie sur le marque-page d’un document pour le retrouver ici.</Vide>)}
    </Onglets></div>
    <ul className="lignes"><li className="ligne"><Link to="/compte"><Icone nom="user" /><span className="txt"><strong>Mon compte</strong><span>Facultatif : créer un compte ou se connecter</span></span><Icone nom="caret-right" /></Link></li><li className="ligne"><Link to="/equipe"><Icone nom="users-three" /><span className="txt"><strong>Espace de l’équipe</strong><span>Administrateur et contributeurs : créer, relire, publier</span></span><Icone nom="caret-right" /></Link></li></ul></div></>
}
