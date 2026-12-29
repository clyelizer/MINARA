import { Link, Route, Routes } from 'react-router-dom'
import { Avis, EnTete, Icone, Vide, type NomIcone } from '@/ui'
import { Page } from './commun'
import { FicheImport, ListeImports, NouvelImport } from './Palmares'
import { actionsPossibles, peut } from './regles'
import { Edition, Fiche, FileRelecture, Liste } from './Ressources'
import { SERVEUR } from '@/store/serveur'
import { useSignalements } from './store'
import { Comptes, Journal, Signalements } from './Suivi'
import './equipe.css'

/** Pas encore reliés à la base : masqués avec le serveur, pour ne pas faire croire qu'une saisie est partagée. */
const LOCAUX = ['palmares', 'signalements']
const PasRelie = ({ titre }: { titre: string }) => <Page titre={titre}>{() => <Vide>Cette partie n’est pas encore reliée à la base. Elle arrive dans une prochaine version.</Vide>}</Page>
function Sommaire() {
  const signalements = useSignalements().donnees ?? []
  return <Page titre="Espace équipe" sous="Réservé aux personnes qui préparent et relisent les contenus" racine>{({ etat, moi }) => {
    const enFile = etat.ressources.filter((r) => !['draft', 'rejected', 'withdrawn', 'published'].includes(r.etat) && actionsPossibles(etat, moi.id, r.id).length).length
    const imports = etat.imports.filter((i) => i.etat === 'submitted' && peut(moi, 'ranking.publish') && i.saisiPar !== moi.id).length
    const ouverts = signalements.filter((s) => s.etat === 'received' || s.etat === 'under_review').length
    const l: [string, string, string, NomIcone][] = [
      ['ressources', 'Ressources', 'Créer un brouillon, suivre son avancement', 'books'],
      ['relecture', 'File de relecture', enFile ? `${enFile} à traiter avec ce compte` : 'Rien à traiter avec ce compte', 'clipboard-text'],
      ['palmares', 'Imports du palmarès', imports ? `${imports} à publier avec ce compte` : 'Importer une liste officielle sans identités', 'ranking'],
      ['signalements', 'Signalements', !peut(moi, 'claim.handle') ? 'Non accessible avec ce compte' : ouverts ? `${ouverts} en cours` : 'Aucun en cours', 'flag'],
      ['comptes', 'Comptes et permissions', peut(moi, 'user.manage') ? 'Donner ou retirer le droit de créer, relire, publier' : 'Réservé à l’administrateur', 'users-three'],
      ['journal', 'Journal', 'Historique des décisions', 'clock-counter-clockwise'],
    ]
    if (moi.role === 'admin') l.unshift(...l.splice(4, 1))
    if (moi.role === 'student') return <Avis icone="lock-simple">Un étudiant n’a pas accès à cet espace. Il utilise les cours, les examens et la bibliothèque, avec ou sans compte.</Avis>
    return <ul className="lignes">{l.filter(([v]) => !SERVEUR || !LOCAUX.includes(v)).map(([v, t, d, i]) => <li key={v} className="ligne"><Link to={`/equipe/${v}`}><Icone nom={i} /><span className="txt"><strong>{t}</strong><span>{d}</span></span><Icone nom="caret-right" /></Link></li>)}</ul>
  }}</Page>
}
export default () => (
  <Routes>
    <Route index element={<Sommaire />} />
    <Route path="ressources" element={<Liste />} /><Route path="ressources/nouvelle" element={<Edition key="n" />} /><Route path="ressources/:id" element={<Fiche />} /><Route path="ressources/:id/modifier" element={<Edition key="m" />} />
    <Route path="relecture" element={<FileRelecture />} />
    {SERVEUR ? <><Route path="palmares/*" element={<PasRelie titre="Imports du palmarès" />} /><Route path="signalements" element={<PasRelie titre="Signalements" />} /></> : <><Route path="palmares" element={<ListeImports />} /><Route path="palmares/nouveau" element={<NouvelImport />} /><Route path="palmares/:id" element={<FicheImport />} /><Route path="signalements" element={<Signalements />} /></>}
    <Route path="comptes" element={<Comptes />} /><Route path="journal" element={<Journal />} />
    <Route path="*" element={<><EnTete titre="Page introuvable" retour={{ vers: '/equipe', texte: 'Espace équipe' }} /><Vide>Cette page n’existe pas.</Vide></>} />
  </Routes>
)
