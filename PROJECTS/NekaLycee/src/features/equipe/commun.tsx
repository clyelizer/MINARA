import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useCompte, type Compte } from '@/store/compte'
import { SERVEUR } from '@/store/serveur'
import { Avis, Chargement, EnTete, Icone, Tiroir } from '@/ui'
import { ETATS, PERMISSIONS, Refus, ROLES, type Etat, type EtatRessource, type Personne } from './regles'
import { choisirActeur, useEquipe } from './store'

export interface Contexte { etat: Etat; moi: Personne }
export const dateCourte = (t: number) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
export const dateHeure = (t: number) => new Date(t).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })
export const nomDe = (e: Etat, id?: string) => e.personnes.find((p) => p.id === id)?.nom ?? (id ? 'Compte inconnu' : 'Automatique')
export const resume = (p: Personne) => p.role !== 'contributor' ? ROLES[p.role] : `Contributeur. ${p.permissions.map((x) => PERMISSIONS[x]).join(', ') || 'Aucune permission'}`
export const tonEtat = (e: EtatRessource) => (e === 'published' ? 'ok' as const : e === 'rejected' || e === 'withdrawn' ? 'at' as const : undefined)
export { ETATS }

interface Props { titre: string; sous?: string; racine?: boolean; retour?: { vers: string; texte: string }; action?: (c: Contexte) => ReactNode; children: (c: Contexte) => ReactNode }
const entete = ({ titre, sous, racine, retour }: Props, x?: ReactNode) => <EnTete titre={titre} sous={sous} retour={racine ? undefined : retour ?? { vers: '/equipe', texte: 'Espace équipe' }}>{x}</EnTete>
/** Cadre commun. Avec le serveur : il faut un compte de l'équipe et la double authentification. */
export const Page = (p: Props) => (SERVEUR ? <Porte {...p} /> : <Dedans {...p} />)
function Porte(p: Props) {
  const e = useCompte()
  const arret = (t: string, bouton?: string) => <>{entete(p)}<div className="pile-l"><Avis icone="lock-simple">{t}</Avis>{bouton && <div><Link className="btn principal" to="/compte">{bouton}</Link></div>}</div></>
  if (e.phase === 'charge') return <>{entete(p)}<Chargement /></>
  if (e.phase === 'erreur') return arret(e.message, 'Ouvrir mon compte')
  if (e.phase === 'absent') return arret('Cet espace est réservé à l’administrateur et aux contributeurs. Connecte-toi pour y entrer.', 'Se connecter')
  if (e.compte.role === 'student') return arret('Ton compte est un compte étudiant. Pour contribuer, demande à l’administrateur de te donner le rôle de contributeur.', 'Ouvrir mon compte')
  if (!e.compte.double) return arret('Il reste à confirmer la double authentification, obligatoire pour l’équipe.', 'Confirmer')
  return <Dedans {...p} c={e.compte} />
}
function Dedans({ c, ...p }: Props & { c?: Compte }) {
  const { donnees, erreur, recharger } = useEquipe(c)
  return (<>
    {entete(p, donnees && p.action?.(donnees))}
    {erreur ? <div className="pile"><Avis ton="erreur" icone="warning-circle">{SERVEUR ? `${(erreur as Error).message}` : 'Les données de ce navigateur sont inaccessibles. Vérifiez que la navigation privée n’est pas active.'}</Avis>{SERVEUR && <div><button type="button" className="btn" onClick={recharger}><Icone nom="arrow-clockwise" />Réessayer</button></div>}</div> : !donnees ? <Chargement /> : <>
      {SERVEUR ? <p className="second eq-moi">{donnees.moi.nom}, {resume(donnees.moi)}. <Link to="/compte">Mon compte</Link></p> : <div className="eq-qui">
        <Avis ton="at" icone="flask">Démonstration locale. Aucun serveur n’est branché : comptes fictifs, rien n’est publié, tout reste dans ce navigateur.</Avis>
        <label className="champ"><span>Compte utilisé pour l’essai</span>
          <select className="saisie" value={donnees.moi.id} onChange={(e) => void choisirActeur(e.target.value)}>
            {donnees.etat.personnes.map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}
          </select><small>{resume(donnees.moi)}</small></label>
      </div>}
      {p.children(donnees)}
    </>}
  </>)
}

export function Champ({ nom, aide, erreur, children }: { nom: string; aide?: string; erreur?: string; children: ReactNode }) {
  return <label className="champ"><span>{nom}</span>{children}{aide && <small>{aide}</small>}{erreur && <span className="eq-erreur">{erreur}</span>}</label>
}

/** Exécute une opération et montre le refus éventuel près du bouton. */
export function useOperation() {
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null)
  const [occupe, setOccupe] = useState(false)
  const lancer = async (f: () => Promise<void>, succes?: string): Promise<boolean> => {
    setOccupe(true); setMessage(null)
    try { await f(); if (succes) setMessage({ ok: true, texte: succes }); return true } catch (e) { setMessage({ ok: false, texte: e instanceof Refus ? e.message : 'L’enregistrement a échoué. Réessayez.' }); return false } finally { setOccupe(false) }
  }
  const retour = <div role="status">{message && <Avis ton={message.ok ? undefined : 'erreur'} icone={message.ok ? 'check-circle' : 'warning-circle'}>{message.texte}</Avis>}</div>
  return { lancer, occupe, retour, effacer: () => setMessage(null) }
}

/** Une décision négative demande toujours une explication écrite. */
export function TiroirMotif({ ouvert, titre, aide, bouton, fermer, valider }: { ouvert: boolean; titre: string; aide: string; bouton: string; fermer: () => void; valider: (motif: string) => Promise<boolean> }) {
  const [motif, setMotif] = useState('')
  const [tente, setTente] = useState(false)
  const champ = useRef<HTMLTextAreaElement>(null)
  useEffect(() => { if (ouvert) { setMotif(''); setTente(false) } }, [ouvert])
  const court = motif.trim().length < 10
  const envoyer = async () => { setTente(true); if (court) { champ.current?.focus(); return } if (await valider(motif)) fermer() }
  return (
    <Tiroir ouvert={ouvert} fermer={fermer} titre={titre} pied={<button type="button" className="btn principal" onClick={() => void envoyer()}>{bouton}</button>}>
      <Champ nom="Explication" aide={aide} erreur={tente && court ? 'Écrivez au moins 10 caractères.' : undefined}><textarea ref={champ} className="saisie" value={motif} aria-invalid={tente && court} onChange={(e) => setMotif(e.target.value)} /></Champ>
    </Tiroir>
  )
}
export const LienExterne = ({ url }: { url: string }) => <a className="eq-lien" href={url} target="_blank" rel="noopener noreferrer">{new URL(url).hostname}<Icone nom="arrow-square-out" /></a>
