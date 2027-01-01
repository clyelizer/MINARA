import { client, ok, traduire, ErreurCompte, type Compte } from '@/store/compte'
import { SERVEUR } from '@/store/serveur'
import { change, db, useLecture, type Signalement } from '@/store/db'
import { Refus, agir, changerPermission, changerRole, creer, deciderImport, deposerImport, etatInitial, modifier, traiterSignalement, verifierJournal, type Action, type Etat, type EtatSignalement, type ImportPalmares, type LigneLycee, type Permission, type Role, type Saisie } from './regles'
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
interface LigneImport { id: string; session_year: number; document: string; page_url: string; total: number; private_candidates: number; schools: LigneLycee[]; status: ImportPalmares['etat']; created_by: string | null; created_at: string; decided_by: string | null; reason: string | null }
const versImport = (l: LigneImport): ImportPalmares => ({ id: l.id, session: l.session_year, document: l.document, url: l.page_url, total: l.total, libres: l.private_candidates, lycees: l.schools, etat: l.status, saisiPar: l.created_by ?? '', le: Date.parse(l.created_at), ...(l.decided_by && { decidePar: l.decided_by }), ...(l.reason && { motif: l.reason }) })
async function lireServeur(c: Compte) {
  const s = await client()
  const [gens, lignes, journal, imports] = await Promise.all([
    ok(s.rpc('team_people')) as Promise<{ id: string; nom: string; email: string | null; role: Role; permissions: Permission[] }[]>,
    ok(s.from('resources').select(CHAMPS).not('class_code', 'is', null).order('created_at')) as unknown as Promise<LigneRessource[]>,
    c.role === 'admin' ? ok(s.from('audit_log').select('id,at,actor,action,entity,old_row,new_row').in('entity', ['resources', 'user_roles', 'user_permissions']).order('id', { ascending: false }).limit(300)) as unknown as Promise<LigneJournal[]> : [],
    ok(s.from('ranking_imports').select('*').order('created_at')) as unknown as Promise<LigneImport[]>,
  ])
  const personnes = gens.map((p) => ({ id: p.id, nom: p.nom, role: p.role, permissions: p.permissions, ...(p.email ? { email: p.email } : {}) }))
  const etat: Etat = { personnes, ressources: lignes.map(versRessource), imports: imports.map(versImport), journal: versJournal(journal.reverse(), personnes) }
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

export const importer = (moi: string, i: Omit<ImportPalmares, 'saisiPar' | 'etat' | 'le'>) => SERVEUR ? appeler('submit_ranking_import', { p_id: i.id, p: { session: i.session, document: i.document, url: i.url, total: i.total, libres: i.libres, lycees: i.lycees } }) : executer((e) => deposerImport(e, moi, i, Date.now()))
export const trancherImport = (moi: string, id: string, d: { publier: boolean; echantillonRelu?: boolean; motif?: string }) => SERVEUR ? appeler('decide_ranking_import', { p_id: id, p_publish: d.publier, p_reason: d.motif ?? '' }) : executer((e) => deciderImport(e, moi, id, d, Date.now()))

export async function choisirActeur(id: string) { await (await db()).put('divers', id, ACTEUR); change('divers') }

/** Lecture, règle et écriture dans une même transaction : deux onglets ne peuvent pas s'écraser. */
export async function executer(f: (e: Etat) => Etat) {
  const t = (await db()).transaction('divers', 'readwrite')
  const avant = ((await t.store.get(CLE)) as Etat | undefined) ?? etatInitial()
  let apres: Etat
  try { apres = f(avant); verifierJournal(avant.journal, apres.journal) } catch (x) { t.abort(); await t.done.catch(() => {}); throw x }
  await t.store.put(apres, CLE); await t.done; change('divers')
}
interface LigneSignalement { reference: string; school: string; subject: string; message: string; claimant_name: string; claimant_role: string; claimant_contact: string; status: EtatSignalement; resolution: string | null; created_at: string }
const lireSignalements = async (): Promise<Signalement[]> => (await ok((await client()).from('ranking_claims').select('*').order('created_at').limit(1000)) as LigneSignalement[]).map((l) => ({ reference: l.reference, lycee: l.school, objet: l.subject, message: l.message, nom: l.claimant_name, fonction: l.claimant_role, contact: l.claimant_contact, etat: l.status, le: Date.parse(l.created_at), ...(l.resolution && { decision: l.resolution }) }))
export const useSignalements = () => useLecture('signalements', async () => SERVEUR ? lireSignalements() : (await (await db()).getAll('signalements')).sort((a, b) => a.le - b.le))
export async function decider(qui: string, reference: string, vers: EtatSignalement, reponse: string) {
  if (SERVEUR) { await appeler('handle_claim', { p_reference: reference, p_status: vers, p_resolution: reponse }); change('signalements'); return }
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
