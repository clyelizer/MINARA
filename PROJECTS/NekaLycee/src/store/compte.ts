import { useEffect, useSyncExternalStore } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { ADRESSE, CLE_PUBLIQUE, LOCALE } from './serveur'

// Le compte est facultatif : ce code et la bibliothèque Supabase ne sont chargés qu'en ouvrant Mon compte ou l'espace de l'équipe.
export type RoleCompte = 'student' | 'contributor' | 'admin'
export interface Compte { id: string; email: string; nom: string; role: RoleCompte; permissions: string[]; facteur?: string; double: boolean }
export type EtatCompte = { phase: 'charge' } | { phase: 'absent' } | { phase: 'erreur'; message: string } | { phase: 'connecte'; compte: Compte; recuperation: boolean }

/** Message destiné à la personne. */
export class ErreurCompte extends Error { name = 'ErreurCompte' }
const MESSAGES: Record<string, string> = {
  invalid_credentials: 'Adresse ou mot de passe incorrect.', email_not_confirmed: 'Confirme d’abord ton adresse avec le lien reçu par e-mail.',
  user_already_exists: 'Un compte existe déjà avec cette adresse.', email_exists: 'Un compte existe déjà avec cette adresse.',
  weak_password: 'Ce mot de passe est trop simple. Choisis-en un plus long, avec des lettres et des chiffres.', same_password: 'Choisis un mot de passe différent de l’ancien.',
  over_email_send_rate_limit: 'Trop d’e-mails envoyés pour le moment. Réessaie dans une heure.', over_request_rate_limit: 'Trop d’essais. Patiente quelques minutes.',
  email_address_not_authorized: 'L’envoi d’e-mails n’est pas encore ouvert à toutes les adresses. Réessaie plus tard.', email_address_invalid: 'Cette adresse e-mail n’est pas valide.',
  signup_disabled: 'La création de compte est fermée pour le moment.', mfa_verification_failed: 'Ce code n’est pas le bon. Attends le suivant et réessaie.', mfa_challenge_expired: 'Ce code a expiré. Réessaie avec le code affiché maintenant.',
  reauthentication_needed: 'Reconnecte-toi, puis change ton mot de passe.', insufficient_aal: 'Confirme d’abord avec ton code à 6 chiffres.',
}
export function traduire(e: unknown): ErreurCompte {
  if (e instanceof ErreurCompte) return e
  const x = e as { code?: string; message?: string; status?: number }
  if (x?.code && MESSAGES[x.code]) return new ErreurCompte(MESSAGES[x.code])
  // P0001 : refus écrit par nos propres fonctions, déjà en français.
  if (x?.code === 'P0001' && x.message) return new ErreurCompte(x.message)
  if (!navigator.onLine || /fetch|network|load failed/i.test(x?.message ?? '')) return new ErreurCompte('Le serveur ne répond pas. Vérifie ta connexion et réessaie.')
  return new ErreurCompte('L’opération a échoué. Réessaie.')
}
/** Donne le résultat d'un appel Supabase, ou lève un message lisible. */
export async function ok<R extends { data: unknown; error: unknown }>(p: PromiseLike<R>): Promise<R['data']> {
  let r: R
  try { r = await p } catch (e) { throw traduire(e) }
  if (r.error) throw traduire(r.error)
  return r.data
}

let etat: EtatCompte = { phase: 'charge' }, recuperation = false, tour = 0
const abonnes = new Set<() => void>()
const poser = (e: EtatCompte) => { etat = e; abonnes.forEach((f) => f()) }

let promesse: Promise<SupabaseClient> | undefined
export const client = () => (promesse ??= import('@supabase/supabase-js').then(({ createClient }) => {
  const c = createClient(ADRESSE, CLE_PUBLIQUE, { auth: { storageKey: LOCALE ? 'nekalycee.session.locale' : 'nekalycee.session' } })
  // Appeler Supabase dans cette fonction bloquerait sa session : la lecture est remise au tour suivant.
  c.auth.onAuthStateChange((ev) => { if (ev === 'PASSWORD_RECOVERY') recuperation = true; if (ev !== 'TOKEN_REFRESHED') setTimeout(() => void actualiser()) })
  return c
}).catch((e) => { promesse = undefined; throw e }))

export async function actualiser() {
  const n = ++tour
  const si = (e: EtatCompte) => { if (n === tour) poser(e) }
  try {
    const c = await client()
    const { session } = await ok(c.auth.getSession())
    if (!session) { recuperation = false; return si({ phase: 'absent' }) }
    const acces = (await ok(c.rpc('my_access'))) as { nom: string | null; role: RoleCompte; permissions: string[] } | null
    if (!acces) { await c.auth.signOut({ scope: 'local' }); return si({ phase: 'absent' }) }
    const niveau = await ok(c.auth.mfa.getAuthenticatorAssuranceLevel())
    const facteur = (await ok(c.auth.mfa.listFactors()))?.totp[0]?.id
    si({ phase: 'connecte', recuperation, compte: { id: session.user.id, email: session.user.email ?? '', nom: acces.nom ?? '', role: acces.role, permissions: acces.permissions, facteur, double: niveau?.currentLevel === 'aal2' } })
  } catch (e) { if (etat.phase !== 'connecte') si({ phase: 'erreur', message: traduire(e).message }) } // une coupure passagère ne ferme pas un formulaire ouvert
}
export function useCompte(actif = true): EtatCompte {
  useEffect(() => { if (actif && etat.phase === 'charge') void actualiser() }, [actif])
  return useSyncExternalStore((f) => { abonnes.add(f); return () => { abonnes.delete(f) } }, () => etat)
}

const retour = () => `${location.origin}/compte`
/** Vrai si la session s'ouvre tout de suite, faux si l'adresse doit être confirmée par e-mail. */
export const inscrire = async (nom: string, email: string, password: string) => !!(await ok((await client()).auth.signUp({ email, password, options: { data: { nom }, emailRedirectTo: retour() } }))).session
export const connecter = async (email: string, password: string) => { await ok((await client()).auth.signInWithPassword({ email, password })) }
export const oublier = async (email: string) => { await ok((await client()).auth.resetPasswordForEmail(email, { redirectTo: retour() })) }
export const changerMotDePasse = async (password: string) => { await ok((await client()).auth.updateUser({ password })); recuperation = false; await actualiser() }
export const deconnecter = async () => { const { error } = await (await client()).auth.signOut({ scope: 'local' }); if (error) throw traduire(error) }
export const renommer = async (nom: string) => { await ok((await client()).rpc('rename_me', { p_name: nom })); await actualiser() }
export const supprimerCompte = async () => { const c = await client(); await ok(c.rpc('delete_my_account')); await c.auth.signOut({ scope: 'local' }) }

/** Prépare la double authentification. Une tentative abandonnée est d'abord effacée. */
export async function preparerDouble() {
  const c = await client()
  const tous = (await ok(c.auth.mfa.listFactors()))?.all ?? []
  for (const f of tous) if (f.status === 'unverified') await ok(c.auth.mfa.unenroll({ factorId: f.id }))
  const d = await ok(c.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'NekaLycee' }))
  if (!d || d.type !== 'totp') throw new ErreurCompte('La double authentification n’a pas pu être préparée.')
  return { id: d.id, image: d.totp.qr_code, secret: d.totp.secret }
}
export const confirmerCode = async (factorId: string, code: string) => { await ok((await client()).auth.mfa.challengeAndVerify({ factorId, code })); await actualiser() }
