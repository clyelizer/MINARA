// Règles de l'équipe, sans interface ni stockage. Les mêmes règles sont tenues côté serveur par supabase/migrations.
import type { SourceClasse, TypeRessource } from '@/data'

/** Trois rôles. Un compte neuf est étudiant ; un contributeur n'a que les permissions données une par une par l'administrateur. */
export const ROLES = { student: 'Étudiant', contributor: 'Contributeur', admin: 'Administrateur' } as const
export type Role = keyof typeof ROLES
export const PERMISSIONS = {
  'course.create': 'Créer des cours', 'exercise.create': 'Créer des exercices', 'exam.create': 'Créer des examens',
  'resource.review_pedagogy': 'Relire le contenu', 'resource.review_rights': 'Relire les droits', 'resource.publish': 'Publier ou retirer un contenu',
  'ranking.edit': 'Importer le palmarès', 'ranking.publish': 'Publier le palmarès', 'claim.handle': 'Traiter les signalements',
  'user.manage': 'Voir les comptes', 'role.assign': 'Attribuer les rôles et les permissions', 'audit.read': 'Lire le journal',
} as const
export type Permission = keyof typeof PERMISSIONS
/** Ce qu'un contributeur peut recevoir. Le reste appartient à l'administrateur. */
export const GROUPES: [string, Permission[]][] = [
  ['Créer', ['course.create', 'exercise.create', 'exam.create']],
  ['Relire et publier', ['resource.review_pedagogy', 'resource.review_rights', 'resource.publish']],
  ['Palmarès et signalements', ['ranking.edit', 'ranking.publish', 'claim.handle']],
]
const DELEGABLES = GROUPES.flatMap(([, l]) => l)
const POUR_TYPE: Record<TypeRessource, Permission> = {
  programme: 'course.create', course: 'course.create', video: 'course.create', platform: 'course.create',
  exercise: 'exercise.create', assignment: 'exercise.create', exam: 'exam.create', correction: 'exam.create',
}

export type EtatRessource = 'draft' | 'submitted' | 'review_pedagogy' | 'review_rights' | 'approved' | 'published' | 'rejected' | 'withdrawn'
export const ETATS: Record<EtatRessource, string> = {
  draft: 'Brouillon', submitted: 'Envoyée', review_pedagogy: 'Relecture du contenu', review_rights: 'Relecture des droits',
  approved: 'Prête à publier', published: 'Publiée', rejected: 'À corriger', withdrawn: 'Retirée',
}
export const DROITS = {
  unknown: 'Inconnus', link_only: 'Lien seulement', permission_granted: 'Autorisation écrite', open_licence: 'Licence ouverte', public_domain: 'Domaine public', minara_owned: 'Contenu Minara',
} as const
export type Droits = keyof typeof DROITS
const REDISTRIBUABLE: Droits[] = ['permission_granted', 'open_licence', 'public_domain', 'minara_owned']

export interface Personne { id: string; nom: string; role: Role; permissions: Permission[]; email?: string }
export interface Saisie {
  titre: string; type: TypeRessource; classe: string; matiere: string; chapitre?: string
  sourceTitre: string; organisme: string; sourceClasse: SourceClasse; url: string
  diffusion: 'lien' | 'fichier'; droits: Droits; preuve: string
}
export interface Relecture { genre: 'contenu' | 'droits'; avis: 'approuve' | 'refuse'; par: string; le: number; motif?: string }
export interface RessourceEquipe extends Saisie { id: string; auteur: string; etat: EtatRessource; relectures: Relecture[]; cree: number; publiePar?: string; retrait?: string }
export interface LigneLycee { code: string; admis: number; series: Record<string, number>; mentions: Record<string, number> | null }
export interface ImportPalmares {
  id: string; session: number; document: string; url: string; saisiPar: string; le: number
  total: number; libres: number; lycees: LigneLycee[]
  etat: 'submitted' | 'published' | 'rejected'; decidePar?: string; motif?: string
}
export interface Entree { n: number; le: number; qui: string; action: string; objet: string; avant?: string; apres?: string }
export interface Etat { personnes: Personne[]; ressources: RessourceEquipe[]; imports: ImportPalmares[]; journal: readonly Entree[] }

/** Opération refusée par une règle : le message est destiné à la personne. */
export class Refus extends Error { name = 'Refus' }
const refuser = (m: string): never => { throw new Refus(m) }

export const peut = (p: Personne | undefined, perm: Permission) => !!p && (p.role === 'admin' || (p.role === 'contributor' && p.permissions.includes(perm)))
export const peutCreer = (p: Personne | undefined, type?: TypeRessource) => (type ? peut(p, POUR_TYPE[type]) : GROUPES[0][1].some((x) => peut(p, x)))
const personne = (e: Etat, id: string): Personne => e.personnes.find((p) => p.id === id) ?? refuser('Compte inconnu.')
const exiger = (e: Etat, qui: string, perm: Permission) => { if (!peut(personne(e, qui), perm)) refuser(`Permission manquante : ${PERMISSIONS[perm].toLowerCase()}.`) }
const motifValide = (m: string) => (m.trim().length >= 10 ? m.trim() : refuser('Expliquez votre décision en 10 caractères au moins.'))

/** Seule façon d'écrire dans le journal : ajouter une entrée à la fin. */
export function journaliser(e: Etat, x: Omit<Entree, 'n'>): Etat {
  return { ...e, journal: Object.freeze([...e.journal, Object.freeze({ n: e.journal.length + 1, ...x })]) }
}
/** Contrôle fait à chaque enregistrement : le journal existant doit rester intact. */
export function verifierJournal(avant: readonly Entree[], apres: readonly Entree[]) {
  if (apres.length < avant.length || avant.some((a, i) => JSON.stringify(a) !== JSON.stringify(apres[i]))) refuser('Le journal est en ajout seul.')
}

export function erreursSaisie(s: Saisie): Partial<Record<keyof Saisie, string>> {
  const r: Partial<Record<keyof Saisie, string>> = {}
  if (s.titre.trim().length < 5) r.titre = 'Donnez un titre de 5 caractères au moins.'
  if (!s.classe) r.classe = 'Choisissez une classe.'
  if (!s.matiere) r.matiere = 'Choisissez une matière.'
  if (!s.sourceTitre.trim()) r.sourceTitre = 'Indiquez le document ou la page d’origine.'
  if (!s.organisme.trim()) r.organisme = 'Indiquez l’auteur ou l’organisme.'
  let u: URL | undefined
  try { u = new URL(s.url) } catch { /* adresse illisible */ }
  if (!u || !/^https?:$/.test(u.protocol) || !u.hostname.includes('.')) r.url = 'Indiquez une adresse complète, qui commence par https://.'
  if (s.diffusion === 'fichier' && !REDISTRIBUABLE.includes(s.droits)) r.droits = 'Un fichier hébergé exige un droit établi. Sinon, proposez un lien.'
  if (s.diffusion === 'fichier' && !s.preuve.trim()) r.preuve = 'Indiquez la preuve du droit : courrier, licence, date.'
  return r
}
const controler = (s: Saisie) => { const [m] = Object.values(erreursSaisie(s)); if (m) refuser(m) }

const trouver = (e: Etat, id: string) => e.ressources.find((r) => r.id === id) ?? refuser('Ressource introuvable.')
function remplacer(e: Etat, qui: string, le: number, r: RessourceEquipe, x: Partial<RessourceEquipe>, action: string): Etat {
  const n = { ...r, ...x }
  return journaliser({ ...e, ressources: e.ressources.map((y) => (y.id === r.id ? n : y)) }, { le, qui, action, objet: r.titre, avant: ETATS[r.etat], apres: ETATS[n.etat] })
}

export function creer(e: Etat, qui: string, id: string, s: Saisie, le: number): Etat {
  exiger(e, qui, POUR_TYPE[s.type]); controler(s)
  return journaliser({ ...e, ressources: [...e.ressources, { ...s, id, auteur: qui, etat: 'draft', relectures: [], cree: le }] }, { le, qui, action: 'Brouillon créé', objet: s.titre, apres: ETATS.draft })
}
export function modifier(e: Etat, qui: string, id: string, s: Saisie, le: number): Etat {
  const r = trouver(e, id)
  if (r.auteur !== qui) refuser('Seul l’auteur modifie sa ressource.')
  if (r.etat !== 'draft' && r.etat !== 'rejected') refuser('Une ressource envoyée ne se modifie plus.')
  exiger(e, qui, POUR_TYPE[r.type]); exiger(e, qui, POUR_TYPE[s.type]); controler(s)
  // Les champs sont repris un par un : ni l'auteur ni l'état ne peuvent être changés par cette voie.
  const { titre, type, classe, matiere, chapitre, sourceTitre, organisme, sourceClasse, url, diffusion, droits, preuve } = s
  return remplacer(e, qui, le, r, { titre, type, classe, matiere, chapitre, sourceTitre, organisme, sourceClasse, url, diffusion, droits, preuve }, 'Brouillon modifié')
}

export type Action = 'envoyer' | 'commencer' | 'approuver_contenu' | 'approuver_droits' | 'refuser' | 'publier' | 'retirer'
export const ACTIONS: Record<Action, string> = {
  envoyer: 'Envoyer en relecture', commencer: 'Commencer la relecture', approuver_contenu: 'Approuver le contenu', approuver_droits: 'Approuver les droits', refuser: 'Demander une correction', publier: 'Publier', retirer: 'Retirer',
}
const cycle = (r: RessourceEquipe) => r.relectures.filter((x) => x.avis === 'approuve' && x.par !== r.auteur)
export const relecturesValides = (r: RessourceEquipe) => (['contenu', 'droits'] as const).every((g) => cycle(r).some((x) => x.genre === g))

export function agir(e: Etat, qui: string, id: string, action: Action, le: number, motif = ''): Etat {
  const r = trouver(e, id)
  const depuis = (...etats: EtatRessource[]) => { if (!etats.includes(r.etat)) refuser(`Action impossible : la ressource est à l’étape « ${ETATS[r.etat]} ».`) }
  const pasAuteur = (m: string) => { if (r.auteur === qui) refuser(m) }
  const relire = (genre: Relecture['genre'], avis: Relecture['avis'], m?: string): Relecture[] => [...r.relectures, { genre, avis, par: qui, le, ...(m ? { motif: m } : {}) }]
  switch (action) {
    case 'envoyer':
      depuis('draft', 'rejected'); exiger(e, qui, POUR_TYPE[r.type])
      if (r.auteur !== qui) refuser('Seul l’auteur envoie sa ressource.')
      controler(r)
      // Une version corrigée repart avec deux relectures neuves ; le journal garde les anciennes décisions.
      return remplacer(e, qui, le, r, { etat: 'submitted', relectures: [] }, 'Envoyée en relecture')
    case 'commencer':
      depuis('submitted'); exiger(e, qui, 'resource.review_pedagogy'); pasAuteur('L’auteur ne relit pas sa propre ressource.')
      return remplacer(e, qui, le, r, { etat: 'review_pedagogy' }, 'Relecture commencée')
    case 'approuver_contenu':
      depuis('review_pedagogy'); exiger(e, qui, 'resource.review_pedagogy'); pasAuteur('L’auteur ne relit pas sa propre ressource.')
      return remplacer(e, qui, le, r, { etat: 'review_rights', relectures: relire('contenu', 'approuve') }, 'Contenu approuvé')
    case 'approuver_droits':
      depuis('review_rights'); exiger(e, qui, 'resource.review_rights'); pasAuteur('L’auteur ne relit pas sa propre ressource.')
      controler(r)
      return remplacer(e, qui, le, r, { etat: 'approved', relectures: relire('droits', 'approuve') }, 'Droits approuvés')
    case 'refuser': {
      depuis('review_pedagogy', 'review_rights')
      const contenu = r.etat === 'review_pedagogy'
      exiger(e, qui, contenu ? 'resource.review_pedagogy' : 'resource.review_rights'); pasAuteur('L’auteur ne relit pas sa propre ressource.')
      return remplacer(e, qui, le, r, { etat: 'rejected', relectures: relire(contenu ? 'contenu' : 'droits', 'refuse', motifValide(motif)) }, `Correction demandée : ${motif.trim()}`)
    }
    case 'publier':
      depuis('approved'); exiger(e, qui, 'resource.publish'); pasAuteur('L’auteur ne publie pas sa propre ressource.')
      if (!relecturesValides(r)) refuser('Deux relectures approuvées, contenu et droits, sont nécessaires.')
      return remplacer(e, qui, le, r, { etat: 'published', publiePar: qui }, 'Publiée')
    case 'retirer': {
      depuis('published'); exiger(e, qui, 'resource.publish')
      const m = motifValide(motif)
      return remplacer(e, qui, le, r, { etat: 'withdrawn', retrait: m }, `Retirée : ${m}`)
    }
  }
}
/** Ce que cette personne peut faire maintenant ; même source de vérité que `agir`. */
export const actionsPossibles = (e: Etat, qui: string, id: string): Action[] => (Object.keys(ACTIONS) as Action[]).filter((a) => {
  try { agir(e, qui, id, a, 0, 'motif de contrôle'); return true } catch (x) { if (x instanceof Refus) return false; throw x }
})

export function deposerImport(e: Etat, qui: string, i: Omit<ImportPalmares, 'saisiPar' | 'etat' | 'le'>, le: number): Etat {
  exiger(e, qui, 'ranking.edit')
  const admis = i.lycees.reduce((s, l) => s + l.admis, 0)
  if (!i.lycees.length) refuser('Aucun lycée dans cet import.')
  if (admis + i.libres !== i.total) refuser('Le total ne correspond pas au document.')
  return journaliser({ ...e, imports: [...e.imports, { ...i, saisiPar: qui, etat: 'submitted', le }] }, { le, qui, action: 'Résultats importés', objet: `Session ${i.session}, ${i.document}`, apres: `${admis} admis, ${i.lycees.length} lycées` })
}
export function deciderImport(e: Etat, qui: string, id: string, d: { publier: boolean; echantillonRelu?: boolean; motif?: string }, le: number): Etat {
  exiger(e, qui, 'ranking.publish')
  const i = e.imports.find((x) => x.id === id) ?? refuser('Import introuvable.')
  if (i.etat !== 'submitted') refuser('Cet import est déjà traité.')
  if (i.saisiPar === qui) refuser('La personne qui a saisi les résultats ne peut pas les publier.')
  if (d.publier && !d.echantillonRelu) refuser('Relisez d’abord l’échantillon par rapport au document.')
  const motif = d.publier ? undefined : motifValide(d.motif ?? '')
  const n: ImportPalmares = { ...i, etat: d.publier ? 'published' : 'rejected', decidePar: qui, ...(motif ? { motif } : {}) }
  return journaliser({ ...e, imports: e.imports.map((x) => (x.id === id ? n : x)) }, { le, qui, action: d.publier ? 'Résultats publiés' : `Import refusé : ${motif}`, objet: `Session ${i.session}, ${i.document}` })
}

const changerCompte = (e: Etat, qui: string, c: Personne, x: Partial<Personne>, le: number, action: string, objet: string): Etat =>
  journaliser({ ...e, personnes: e.personnes.map((p) => (p.id === c.id ? { ...p, ...x } : p)) }, { le, qui, action, objet: `${c.nom} : ${objet}` })
const autreCompte = (e: Etat, qui: string, cible: string): Personne => {
  exiger(e, qui, 'role.assign')
  if (qui === cible) refuser('Personne ne modifie son propre rôle ni ses permissions.')
  return personne(e, cible)
}
/** Changer de rôle remet les permissions à zéro : elles sont ensuite données une par une. */
export function changerRole(e: Etat, qui: string, cible: string, role: Role, le: number): Etat {
  const c = autreCompte(e, qui, cible)
  return c.role === role ? e : changerCompte(e, qui, c, { role, permissions: [] }, le, 'Rôle changé', `${ROLES[c.role]}, puis ${ROLES[role]}`)
}
export function changerPermission(e: Etat, qui: string, cible: string, perm: Permission, donner: boolean, le: number): Etat {
  const c = autreCompte(e, qui, cible)
  if (c.role !== 'contributor') refuser('Les permissions se donnent à un contributeur.')
  if (!DELEGABLES.includes(perm)) refuser('Cette permission est réservée à l’administrateur.')
  if (c.permissions.includes(perm) === donner) return e
  return changerCompte(e, qui, c, { permissions: donner ? [...c.permissions, perm] : c.permissions.filter((x) => x !== perm) }, le, donner ? 'Permission donnée' : 'Permission retirée', PERMISSIONS[perm])
}

export type EtatSignalement = 'received' | 'under_review' | 'accepted' | 'rejected'
export const ETATS_SIGNALEMENT: Record<EtatSignalement, string> = { received: 'Reçu', under_review: 'À l’étude', accepted: 'Accepté', rejected: 'Refusé' }
/** Le journal reçoit la référence, jamais le nom ni le contact du demandeur. */
export function traiterSignalement(e: Etat, qui: string, s: { reference: string; etat: EtatSignalement }, vers: EtatSignalement, reponse: string, le: number): { etat: Etat; decision?: string } {
  exiger(e, qui, 'claim.handle')
  const permis = (s.etat === 'received' && vers === 'under_review') || (s.etat === 'under_review' && (vers === 'accepted' || vers === 'rejected'))
  if (!permis) refuser(`Action impossible : le signalement est à l’étape « ${ETATS_SIGNALEMENT[s.etat]} ».`)
  const decision = vers === 'under_review' ? undefined : motifValide(reponse)
  return { decision, etat: journaliser(e, { le, qui, action: 'Signalement traité', objet: s.reference, avant: ETATS_SIGNALEMENT[s.etat], apres: ETATS_SIGNALEMENT[vers] }) }
}

const p = (id: string, nom: string, role: Role, ...permissions: Permission[]): Personne => ({ id, nom, role, permissions })
export const etatInitial = (): Etat => ({
  personnes: [
    p('admin', 'Compte Administrateur', 'admin'),
    p('contrib', 'Compte Cours et exercices', 'contributor', 'course.create', 'exercise.create'), p('examens', 'Compte Examens', 'contributor', 'exam.create'),
    p('contenu', 'Compte Relecture', 'contributor', 'resource.review_pedagogy'), p('droits', 'Compte Droits', 'contributor', 'resource.review_rights', 'claim.handle'),
    p('publication', 'Compte Publication', 'contributor', 'resource.publish', 'ranking.publish'), p('palmares', 'Compte Palmarès', 'contributor', 'ranking.edit', 'claim.handle'),
    p('eleve', 'Compte Étudiant', 'student'),
  ],
  ressources: [], imports: [], journal: [],
})
