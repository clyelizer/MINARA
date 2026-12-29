import { useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { actualiser, changerMotDePasse, confirmerCode, connecter, deconnecter, inscrire, oublier, preparerDouble, renommer, supprimerCompte, traduire, useCompte, type Compte } from '@/store/compte'
import { SERVEUR } from '@/store/serveur'
import { Avis, Chargement, EnTete, Icone, Onglets, Vide } from '@/ui'
import './compte.css'

const RETOUR = { vers: '/espace', texte: 'Mon espace' }
const ROLES = { student: 'Étudiant', contributor: 'Contributeur', admin: 'Administrateur' }

export default function MonCompte() {
  const e = useCompte(SERVEUR)
  const page = (sous: string, x: ReactNode) => <><EnTete titre="Mon compte" sous={sous} retour={RETOUR} /><div className="pile-l cpt">{x}</div></>
  if (!SERVEUR) return page('Facultatif', <Avis icone="info">Les comptes ne fonctionnent pas dans cet aperçu, qui ne peut joindre aucun serveur. Ils s’utilisent dans l’application installée sur son adresse web.</Avis>)
  if (e.phase === 'charge') return page('Facultatif', <Chargement />)
  if (e.phase === 'erreur') return page('Facultatif', <Vide action={<button type="button" className="btn" onClick={() => void actualiser()}><Icone nom="arrow-clockwise" />Réessayer</button>}>{e.message} Tes cours restent disponibles sans compte.</Vide>)
  if (e.phase === 'absent') return page('Facultatif : tout se lit sans compte', <Entrer />)
  if (e.recuperation) return page(e.compte.email, <section className="pile"><h2>Choisis un nouveau mot de passe</h2><MotDePasse bouton="Enregistrer" /></section>)
  return page(e.compte.email, <Connecte key={e.compte.id} c={e.compte} />)
}

/** Formulaire commun : un seul envoi à la fois, message près du bouton. */
function useEnvoi() {
  const [occupe, setOccupe] = useState(false)
  const [m, setM] = useState<{ ok: boolean; t: string } | null>(null)
  const lancer = async (f: () => Promise<string | void>) => {
    setOccupe(true); setM(null)
    try { const t = await f(); if (t) setM({ ok: true, t }); return true } catch (x) { setM({ ok: false, t: traduire(x).message }); return false } finally { setOccupe(false) }
  }
  return { occupe, lancer, refuser: (t: string) => setM({ ok: false, t }), message: <div role="status">{m && <Avis ton={m.ok ? undefined : 'erreur'} icone={m.ok ? 'check-circle' : 'warning-circle'}>{m.t}</Avis>}</div> }
}
const lire = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); return Object.fromEntries([...new FormData(e.currentTarget)].map(([k, v]) => [k, String(v)])) as Record<string, string> }
const Champ = ({ nom, aide, ...p }: { nom: string; aide?: string } & React.InputHTMLAttributes<HTMLInputElement>) => <label className="champ"><span>{nom}</span><input className="saisie" required {...p} />{aide && <small>{aide}</small>}</label>
const NOUVEAU = { name: 'mdp', type: 'password', autoComplete: 'new-password', minLength: 8 } as const

function Entrer() {
  const [o, setO] = useState<'connexion' | 'creation'>('connexion')
  const [oubli, setOubli] = useState(false)
  if (oubli) return <Oubli fermer={() => setOubli(false)} />
  return <Onglets nom="Compte" actif={o} choisir={setO} onglets={[{ id: 'connexion', texte: 'Se connecter' }, { id: 'creation', texte: 'Créer un compte' }]}>{o === 'connexion' ? <Connexion oublier={() => setOubli(true)} /> : <Creation />}</Onglets>
}
function Oubli({ fermer }: { fermer: () => void }) {
  const { occupe, lancer, message } = useEnvoi()
  return <section className="pile"><h2>Mot de passe oublié</h2><form className="pile" onSubmit={(e) => { const d = lire(e); void lancer(async () => { await oublier(d.email.trim()); return 'Si un compte existe avec cette adresse, un lien vient d’être envoyé.' }) }}>
    <Champ nom="Adresse e-mail" name="email" type="email" autoComplete="email" />{message}<div className="rangee"><button className="btn principal" disabled={occupe}>Recevoir un lien</button><button type="button" className="btn" onClick={fermer}>Retour</button></div></form></section>
}
function Connexion({ oublier: demander }: { oublier: () => void }) {
  const { occupe, lancer, message } = useEnvoi()
  return <form className="pile" onSubmit={(e) => { const d = lire(e); void lancer(() => connecter(d.email.trim(), d.mdp)) }}>
    <Champ nom="Adresse e-mail" name="email" type="email" autoComplete="email" /><Champ nom="Mot de passe" name="mdp" type="password" autoComplete="current-password" />{message}
    <div className="rangee"><button className="btn principal" disabled={occupe}>Se connecter</button><button type="button" className="btn discret" onClick={demander}>Mot de passe oublié</button></div></form>
}
function Creation() {
  const { occupe, lancer, message } = useEnvoi()
  return <form className="pile" onSubmit={(e) => { const d = lire(e); void lancer(async () => { if (!(await inscrire(d.nom.trim(), d.email.trim(), d.mdp))) return 'Regarde tes e-mails : un lien permet de confirmer ton adresse.' }) }}>
    <p className="second">Les cours, les exercices et les examens s’utilisent sans compte. Pour l’instant, ta progression et tes notes restent sur cet appareil, même avec un compte.</p>
    <Champ nom="Prénom ou surnom" name="nom" minLength={2} maxLength={40} autoComplete="nickname" aide="Inutile de donner ton nom complet." />
    <Champ nom="Adresse e-mail" name="email" type="email" autoComplete="email" /><Champ nom="Mot de passe" {...NOUVEAU} aide="8 caractères au moins." />
    <p className="petit second">Nous gardons seulement ce surnom et cette adresse. Tu peux supprimer ton compte ici à tout moment. Si tu es mineur, demande l’accord d’un parent.</p>{message}
    <div className="rangee"><button className="btn principal" disabled={occupe}>Créer mon compte</button></div></form>
}
function MotDePasse({ bouton }: { bouton: string }) {
  const { occupe, lancer, refuser, message } = useEnvoi()
  return <form className="pile" onSubmit={(e) => { const f = e.currentTarget, d = lire(e); if (d.mdp !== d.mdp2) return refuser('Les deux mots de passe sont différents.'); void lancer(async () => { await changerMotDePasse(d.mdp); f.reset(); return 'Mot de passe changé.' }) }}>
    <Champ nom="Nouveau mot de passe" {...NOUVEAU} aide="8 caractères au moins." /><Champ nom="Répète le mot de passe" {...NOUVEAU} name="mdp2" />{message}<div className="rangee"><button className="btn" disabled={occupe}>{bouton}</button></div></form>
}

function Connecte({ c }: { c: Compte }) {
  const { occupe, lancer, message } = useEnvoi()
  const [demande, setDemande] = useState(false)
  const equipe = c.role !== 'student'
  return <>
    <dl className="cpt-infos"><div><dt>Rôle</dt><dd>{ROLES[c.role]}</dd></div></dl>
    {equipe && <Double c={c} />}
    <section className="pile"><h2>Surnom</h2><form className="pile" onSubmit={(e) => { const d = lire(e); void lancer(async () => { await renommer(d.nom); return 'Surnom enregistré.' }) }}>
      <Champ nom={equipe ? 'Nom vu par l’équipe' : 'Prénom ou surnom'} name="nom" defaultValue={c.nom} minLength={2} maxLength={40} /><div className="rangee"><button className="btn" disabled={occupe}>Enregistrer</button></div></form></section>
    <section className="pile"><h2>Mot de passe</h2><MotDePasse bouton="Changer le mot de passe" /></section>
    <section className="pile"><h2>Session</h2>{message}<div className="rangee"><button type="button" className="btn" disabled={occupe} onClick={() => void lancer(deconnecter)}>Se déconnecter</button>{!equipe && !demande && <button type="button" className="btn danger" onClick={() => setDemande(true)}><Icone nom="trash" />Supprimer mon compte</button>}</div>
      {demande && <div className="vide" role="alert"><p>Supprimer ton compte du serveur ? Cette action est définitive. Ce qui est enregistré sur cet appareil reste.</p><div className="rangee"><button type="button" className="btn danger" disabled={occupe} onClick={() => void lancer(supprimerCompte)}>Supprimer mon compte</button><button type="button" className="btn" onClick={() => setDemande(false)}>Annuler</button></div></div>}</section>
  </>
}

/** Obligatoire pour l'équipe : la base refuse toute action sans ce second code. */
function Double({ c }: { c: Compte }) {
  const { occupe, lancer, message } = useEnvoi()
  const [p, setP] = useState<{ id: string; image: string; secret: string } | null>(null)
  if (c.double) return <section className="pile"><h2>Espace de l’équipe</h2><Avis icone="shield-check">Double authentification confirmée.</Avis><div><Link className="btn principal" to="/equipe">Ouvrir l’espace de l’équipe</Link></div></section>
  const id = c.facteur ?? p?.id
  return <section className="pile"><h2>Double authentification</h2>
    <p className="second">{c.facteur ? 'Ouvre ton application d’authentification et écris le code affiché pour NekaLycee.' : 'Elle protège les contenus des élèves. Il faut une application comme Google Authenticator ou Microsoft Authenticator sur ton téléphone.'}</p>
    {!id ? <div><button type="button" className="btn principal" disabled={occupe} onClick={() => void lancer(async () => setP(await preparerDouble()))}>Activer</button></div>
      : <form className="pile" onSubmit={(e) => { const d = lire(e); void lancer(() => confirmerCode(id, d.code.replace(/\s/g, ''))) }}>
        {p && !c.facteur && <><img className="cpt-qr" src={p.image} alt="Code QR à lire avec l’application d’authentification" width={200} height={200} /><p className="petit">Sans appareil photo, écris cette clé dans l’application : <code>{p.secret}</code></p></>}
        <Champ nom="Code à 6 chiffres" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" /><div className="rangee"><button className="btn principal" disabled={occupe}>Confirmer</button></div></form>}
    {message}</section>
}
