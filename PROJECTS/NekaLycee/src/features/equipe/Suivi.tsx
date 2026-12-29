import { useState, type ReactNode } from 'react'
import { pluriel } from '@/data'
import type { Signalement } from '@/store/db'
import { Avis, Chargement, Etiquette, Icone, Tiroir, Vide } from '@/ui'
import { Page, TiroirMotif, dateHeure, nomDe, nomsRoles, useOperation, type Contexte } from './commun'
import { ETATS_SIGNALEMENT, ROLES, changerRole, peut, type EtatSignalement, type Personne, type Role } from './regles'
import { decider, executer, useSignalements } from './store'

export const Signalements = () => <Page titre="Signalements" sous="Accusé de réception sous 2 jours ouvrés, décision sous 10">{({ moi }) => peut(moi, 'claim.handle') ? <ListeSignalements moi={moi.id} /> : <Vide>Ce compte ne lit pas les signalements. Choisissez le Compte Droits ou le Compte Palmarès.</Vide>}</Page>
function ListeSignalements({ moi }: { moi: string }) {
  const { donnees, erreur } = useSignalements()
  if (erreur) return <Avis ton="erreur">Les signalements n’ont pas pu être lus.</Avis>
  if (!donnees) return <Chargement />
  if (!donnees.length) return <Vide>Aucun signalement. Ceux envoyés depuis une fiche du palmarès sur ce navigateur arrivent ici.</Vide>
  const ouverts = donnees.filter((s) => s.etat === 'received' || s.etat === 'under_review'), clos = donnees.filter((s) => !ouverts.includes(s))
  return <div className="pile-l">{([['À traiter', ouverts], ['Traités', clos]] as const).map(([t, l]) => l.length > 0 && <section key={t} className="pile"><h2>{t}</h2>{l.map((s) => <Un key={s.reference} s={s} moi={moi} />)}</section>)}</div>
}
function Un({ s, moi }: { s: Signalement; moi: string }) {
  const [vers, setVers] = useState<EtatSignalement | null>(null)
  const { lancer, occupe, retour } = useOperation()
  const faire = (v: EtatSignalement, m = '') => lancer(() => decider(moi, s.reference, v, m))
  return <article className="a-marge"><div className="marge"><strong>{new Date(s.le).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })}</strong>reçu</div>
    <div className="corps"><h3>{s.objet}</h3><p className="petit second">Dossier {s.reference}. {s.lycee}</p><p>{s.message}</p><p className="petit">{s.nom}, {s.fonction}. {s.contact}</p>
      <div className="rangee"><Etiquette ton={s.etat === 'accepted' ? 'ok' : undefined}>{ETATS_SIGNALEMENT[s.etat]}</Etiquette></div>{s.decision && <p>Réponse : {s.decision}</p>}{retour}
      {s.etat === 'received' && <div><button type="button" className="btn principal" disabled={occupe} onClick={() => void faire('under_review')}>Commencer l’étude</button></div>}
      {s.etat === 'under_review' && <div className="rangee"><button type="button" className="btn principal" onClick={() => setVers('accepted')}>Accepter</button><button type="button" className="btn danger" onClick={() => setVers('rejected')}>Refuser</button></div>}
      <TiroirMotif ouvert={!!vers} fermer={() => setVers(null)} titre={vers === 'accepted' ? 'Accepter le signalement' : 'Refuser le signalement'} bouton={vers === 'accepted' ? 'Accepter' : 'Refuser'} aide="Réponse motivée, destinée au demandeur." valider={(m) => faire(vers!, m)} />
    </div></article>
}

export const Comptes = () => <Page titre="Comptes et rôles" sous="Une personne peut avoir plusieurs rôles">{(c) => <ListeComptes {...c} />}</Page>
function ListeComptes({ etat, moi }: Contexte) {
  const [ouvert, setOuvert] = useState<string | null>(null)
  const { lancer, occupe, retour, effacer } = useOperation()
  if (!peut(moi, 'user.manage')) return <Vide>Ce compte ne voit pas les comptes de l’équipe. Choisissez le Compte Administration.</Vide>
  const droit = peut(moi, 'role.assign')
  const ligne = (p: Personne) => <><Icone nom="user" /><span className="txt"><strong>{p.nom}</strong><span>{nomsRoles(p)}{p.id === moi.id && '. Compte utilisé'}</span></span></>
  const cible = etat.personnes.find((p) => p.id === ouvert)
  return <div className="pile">
    <Avis icone="lock-simple">{droit ? 'Personne ne modifie ses propres rôles : votre ligne est verrouillée.' : 'Seul un super-administrateur attribue les rôles.'}</Avis>
    <ul className="lignes">{etat.personnes.map((p) => <li key={p.id} className="ligne">{droit && p.id !== moi.id ? <button type="button" className="zone" aria-haspopup="dialog" onClick={() => { effacer(); setOuvert(p.id) }}>{ligne(p)}<Icone nom="caret-right" /></button> : <div className="zone rangee" style={{ padding: '10px 14px', flexWrap: 'nowrap', flex: 1, minBlockSize: 60 }}>{ligne(p)}</div>}</li>)}</ul>
    {cible && <Roles cible={cible} fermer={() => setOuvert(null)} occupe={occupe} retour={retour} changer={(r, d) => void lancer(() => executer((e) => changerRole(e, moi.id, cible.id, r, d, Date.now())))} />}
  </div>
}
function Roles({ cible, fermer, occupe, retour, changer }: { cible: Personne; fermer: () => void; occupe: boolean; retour: ReactNode; changer: (r: Role, donner: boolean) => void }) {
  return <Tiroir ouvert fermer={fermer} titre={cible.nom}><fieldset className="pile"><legend className="sr">Rôles</legend>{(Object.keys(ROLES) as Role[]).map((r) => <label key={r} className="choix"><input type="checkbox" checked={cible.roles.includes(r)} disabled={occupe} onChange={(e) => changer(r, e.target.checked)} /><strong>{ROLES[r]}</strong></label>)}</fieldset>{retour}</Tiroir>
}

export const Journal = () => {
  const [n, setN] = useState(30)
  return <Page titre="Journal" sous="Chaque décision est ajoutée, aucune n’est modifiée">{({ etat, moi }) => !peut(moi, 'audit.read') ? <Vide>Ce compte ne lit pas le journal. Choisissez le Compte Administration.</Vide> : !etat.journal.length ? <Vide>Le journal est vide.</Vide> : <div className="pile">
    <p className="second">{pluriel(etat.journal.length, 'entrée')}, de la plus récente à la plus ancienne.</p>
    <ol className="lignes eq-journal">{[...etat.journal].reverse().slice(0, n).map((x) => <li key={x.n}><strong>{x.action}</strong><span>{x.objet}</span><span className="petit second">{nomDe(etat, x.qui)}, {dateHeure(x.le)}{x.apres && `. ${x.avant ? `${x.avant}, puis ${x.apres}` : x.apres}`}</span></li>)}</ol>
    {etat.journal.length > n && <div><button type="button" className="btn" onClick={() => setN(n + 30)}>Afficher 30 entrées de plus</button></div>}
  </div>}</Page>
}
