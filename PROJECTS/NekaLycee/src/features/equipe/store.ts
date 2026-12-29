import { client, ok, traduire, ErreurCompte, type Compte } from '@/store/compte'
import { SERVEUR } from '@/store/serveur'
import { change, db, useLecture, type Signalement } from '@/store/db'
import { Refus, agir, changerPermission, changerRole, creer, etatInitial, modifier, traiterSignalement, verifierJournal, type Action, type Etat, type EtatSignalement, type Permission, type Role, type Saisie } from './regles'
import { versJournal, versRessource, type LigneJournal, type LigneRessource } from './traduction'

// Deux modes, choisis à la construction : la vraie base (SERVEUR), ou une démonstration qui reste dans ce navigateur (aperçu).
const CLE = 'equipe:etat2', ACTEUR = 'equipe:acteur'
async function lireDemo() {
  const b = await db()
  const etat = ((await b.get('divers', CLE)) as Etat | undefined) ?? etatInitial()
  const acteur = ((await b.get('divers', ACTEUR)) as string | undefined) ?? 'admin'
  return { etat, moi: etat.personnes.find((p) => p.id === acteur) ?? etat.personnes[0] }
}
const CHAMPS = 'id,kind,title,class_code,subject_key,chapter_key,rights,rights_evidence,status,created_by,published_by,withdrawn_reason,created_at,submitted_at,external_url,sources(title,organisation,source_class),reviews(kind,decision,comment,reviewer_id,created_at)'
async function lireServeur(c: Compte) {
  const s = await client()
  const [gens, lignes, journal] = await Promise.all([
    ok(s.rpc('team_people')) as Promise<{ id: string; nom: string; email: string | null; role: Role; permissions: Permission[] }[]>,
    ok(s.from('resources').select(CHAMPS).not('class_code', 'is', null).order('created_at')) as unknown as Promise<LigneRessource[]>,
    c.role === 'admin' ? ok(s.from('audit_log').select('id,at,actor,action,entity,old_row,new_row').in('entity', ['resources', 'user_roles', 'user_permissions']).order('id', { ascending: false }).limit(300)) as unknown as Promise<LigneJournal[]> : [],
  ])
  const personnes = gens.map((p) => ({ id: p.id, nom: p.nom, role: p.role, permissions: p.permissions, ...(p.email ? { email: p.email } : {}) }))
  const etat: Etat = { personnes, ressources: lignes.map(versRessource), imports: [], journal: versJournal(journal.reverse(), personnes) }
  return { etat, moi: personnes.find((p) => p.id === c.id) ?? { id: c.id, nom: c.nom, role: c.role, permissions: c.permissions as Permission[] } }
}
export const useEquipe = (c?: Compte) => useLecture('divers', () => (SERVEUR ? lireServeur(c!) : lireDemo()), [c])

const appeler = async (f: string, x: Record<string, unknown>) => {
  try { await ok((await client()).rpc(f, x)) } catch (e) { throw new Refus((e instanceof ErreurCompte ? e : traduire(e)).message) } finally { change('divers') }
}
/** Chaque opération : la fonction de la base, ou la même règle appliquée à la démonstration. */
export const enregistrer = (moi: string, id: string, s: Saisie, nouvelle: boolean) => SERVEUR ? appeler('save_resource', { p_id: id, p: s })
  : executer((e) => (nouvelle ? creer : modifier)(e, moi, id, s, Date.now()))
export const agirSur = (moi: string, id: string, a: Action, motif = '') => SERVEUR ? appeler('resource_action', { p_id: id, p_action: a, p_reason: motif }) : executer((e) => agir(e, moi, id, a, Date.now(), motif))
export const donnerRole = (moi: string, cible: string, r: Role) => SERVEUR ? appeler('set_role', { p_user: cible, p_role: r }) : executer((e) => changerRole(e, moi, cible, r, Date.now()))
export const donnerPermission = (moi: string, cible: string, x: Permission, donner: boolean) => SERVEUR ? appeler('set_permission', { p_user: cible, p_permission: x, p_give: donner }) : executer((e) => changerPermission(e, moi, cible, x, donner, Date.now()))

export async function choisirActeur(id: string) { await (await db()).put('divers', id, ACTEUR); change('divers') }

/** Lecture, règle et écriture dans une même transaction : deux onglets ne peuvent pas s'écraser. */
export async function executer(f: (e: Etat) => Etat) {
  const t = (await db()).transaction('divers', 'readwrite')
  const avant = ((await t.store.get(CLE)) as Etat | undefined) ?? etatInitial()
  let apres: Etat
  try { apres = f(avant); verifierJournal(avant.journal, apres.journal) } catch (x) { t.abort(); await t.done.catch(() => {}); throw x }
  await t.store.put(apres, CLE); await t.done; change('divers')
}
export const useSignalements = () => useLecture('signalements', async () => (await (await db()).getAll('signalements')).sort((a, b) => a.le - b.le))
export async function decider(qui: string, reference: string, vers: EtatSignalement, reponse: string) {
  const t = (await db()).transaction(['divers', 'signalements'], 'readwrite')
  const divers = t.objectStore('divers'), table = t.objectStore('signalements')
  const avant = ((await divers.get(CLE)) as Etat | undefined) ?? etatInitial()
  const s: Signalement | undefined = await table.get(reference)
  try {
    if (!s) throw new Refus('Signalement introuvable.')
    const { etat, decision } = traiterSignalement(avant, qui, s, vers, reponse, Date.now())
    await table.put({ ...s, etat: vers, ...(decision ? { decision } : {}) }); await divers.put(etat, CLE)
  } catch (x) { t.abort(); await t.done.catch(() => {}); throw x }
  await t.done; change('signalements'); change('divers')
}
