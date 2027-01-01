import { client, ErreurCompte, ok, traduire } from '@/store/compte'
import { change, useLecture } from '@/store/db'
import { adresseImage, COMPLET, versDocument, type LigneDocument } from '@/store/contenus'
import type { Document, GenreDocument } from '@/data/documents'
import { imagesDe, formulesDe } from '@/ui/lireMarkdown'
import { MOTEUR, type Depot, type ImagePrete } from './depot'
import { peut, Refus, type Droits, type EtatRessource, type Permission, type Personne } from './regles'

export const PERMISSION: Record<GenreDocument, Permission> = { lecon: 'course.create', exercice: 'exercise.create', quiz: 'exercise.create', devoir: 'exercise.create', examen: 'exam.create' }
export const RUBRIQUES: Record<GenreDocument, { nom: string; un: string; aide: string }> = {
  lecon: { nom: 'Leçons', un: 'une leçon', aide: 'Cours et résumés' }, exercice: { nom: 'Exercices', un: 'une série d’exercices', aide: 'Feuilles de TD, séries' }, quiz: { nom: 'Quiz', un: 'un quiz', aide: 'Questions à choix' },
  devoir: { nom: 'Devoirs', un: 'un devoir', aide: 'Devoirs et compositions de lycée' }, examen: { nom: 'Sujets d’examen', un: 'un sujet d’examen', aide: 'Sujets et annales du bac' },
}
export interface Resume { id: string; genre: GenreDocument; titre: string; classes: string[]; matieres: string[]; annee: number | null; etat: EtatRessource; alertes: string[]; aVerifier: string[]; indice: string | null; modifie: number }
export interface FicheDocument {
  type: GenreDocument; titre: string; classes: string[]; matieres: string[]; chapitres: string[]; annee: string; session: string; duree: string; coefficient: string; lycee: string
  origine: string; url: string; droits: Droits; preuve: string; corrige_de: string; a_verifier: string[]
}
export const FICHE_VIDE: FicheDocument = { type: 'exercice', titre: '', classes: [], matieres: [], chapitres: [], annee: '', session: '', duree: '', coefficient: '', lycee: '', origine: '', url: '', droits: 'unknown', preuve: '', corrige_de: '', a_verifier: [] }
export interface Version { id: number; auteur: string | null; le: number; exercices: number }
export interface Avis { genre: 'contenu' | 'droits'; bon: boolean; motif: string; par: string; le: number }
export interface Dossier { doc: Document; fiche: FicheDocument; etat: EtatRessource; auteurs: string[]; alertes: string[]; avis: Avis[]; versions: Version[]; retrait: string | null; indice: string | null; envoye: number | null; cree: number; indices: Record<string, string> }

export const jeton = async () => (await (await client()).auth.getSession()).data.session?.access_token
export const voirImage = (id: string) => adresseImage(id, jeton)
async function lireListe(): Promise<Resume[]> {
  const s = await client(), r: Resume[] = []
  for (let de = 0; ; de += 1000) {
    const l = await ok(s.from('documents').select('id,kind,title,class_codes,subject_keys,year,status,alerts,to_check,subject_hint,updated_at').order('updated_at', { ascending: false }).order('id').range(de, de + 999)) as { id: string; kind: GenreDocument; title: string; class_codes: string[]; subject_keys: string[]; year: number | null; status: EtatRessource; alerts: string[]; to_check: string[]; subject_hint: string | null; updated_at: string }[]
    r.push(...l.map((x) => ({ id: x.id, genre: x.kind, titre: x.title, classes: x.class_codes, matieres: x.subject_keys, annee: x.year, etat: x.status, alertes: x.alerts, aVerifier: x.to_check, indice: x.subject_hint, modifie: Date.parse(x.updated_at) }))); if (l.length < 1000) return r
  }
}
export const useListe = () => useLecture('divers', lireListe)
type LigneDossier = Omit<LigneDocument, 'exercises'> & { status: EtatRessource; rights: Droits; rights_evidence: string | null; alerts: string[]; to_check: string[]; subject_hint: string | null; withdrawn_reason: string | null; submitted_at: string | null; created_at: string; document_editors: { user_id: string }[]; document_reviews: { kind: string; decision: string; comment: string | null; reviewer_id: string; created_at: string }[]; exercises: (LigneDocument['exercises'][number] & { chapter_hint: string | null })[] }
async function lireDossier(id: string): Promise<Dossier | null> {
  const s = await client()
  const [l, versions] = await Promise.all([
    ok(s.from('documents').select(`${COMPLET.replace('solution,active)', 'solution,active,chapter_hint)')},status,rights,rights_evidence,alerts,to_check,subject_hint,withdrawn_reason,submitted_at,created_at,document_editors(user_id),document_reviews(kind,decision,comment,reviewer_id,created_at)`).eq('id', id).limit(1)) as unknown as Promise<LigneDossier[]>,
    ok(s.from('document_revisions').select('id,author,created_at,exercise_count').eq('document_id', id).order('id', { ascending: false }).limit(20)) as unknown as Promise<{ id: number; author: string | null; created_at: string; exercise_count: number }[]>,
  ])
  const x = l[0]; if (!x) return null
  const doc = versDocument(x), t = (v: unknown) => (v === null || v === undefined ? '' : String(v))
  return { doc, etat: x.status, auteurs: x.document_editors.map((e) => e.user_id), alertes: x.alerts, retrait: x.withdrawn_reason, indice: x.subject_hint, envoye: x.submitted_at ? Date.parse(x.submitted_at) : null, cree: Date.parse(x.created_at),
    fiche: { type: x.kind, titre: x.title, classes: x.class_codes, matieres: x.subject_keys, chapitres: x.chapter_keys, annee: t(x.year), session: t(x.session), duree: t(x.duration_minutes), coefficient: t(x.coefficient), lycee: t(x.school), origine: t(x.origin), url: t(x.origin_url), droits: x.rights, preuve: t(x.rights_evidence), corrige_de: t(x.solution_of), a_verifier: x.to_check },
    avis: x.document_reviews.filter((r) => x.submitted_at && r.created_at >= x.submitted_at).map((r) => ({ genre: r.kind === 'rights' ? 'droits' as const : 'contenu' as const, bon: r.decision === 'approved', motif: r.comment ?? '', par: r.reviewer_id, le: Date.parse(r.created_at) })).sort((a, b) => a.le - b.le),
    versions: versions.map((v) => ({ id: v.id, auteur: v.author, le: Date.parse(v.created_at), exercices: v.exercise_count })), indices: Object.fromEntries(x.exercises.flatMap((e) => (e.chapter_hint ? [[e.id, e.chapter_hint]] : []))) }
}
export const useDossier = (id: string) => useLecture('divers', () => lireDossier(id), [id])

async function appeler<T>(f: string, x: Record<string, unknown>): Promise<T> {
  try { return await ok((await client()).rpc(f, x)) as T } catch (e) { throw new Refus((e instanceof ErreurCompte ? e : traduire(e)).message) }
}
const puis = <T,>(p: Promise<T>) => p.finally(() => change('divers'))
export const creerDocument = (d: Depot, images: ImagePrete[], fiche: FicheDocument) => puis(appeler<string>('create_document', { p: { fiche: { ...fiche, a_verifier: aVerifier(fiche, d.manquantes), ...(d.indice && { indice: d.indice }) }, consignes: d.consignes, exercices: d.exercices, images, methode: d.methode, moteur: MOTEUR, alertes: d.alertes } }))
export const enregistrerFiche = (id: string, version: number, f: FicheDocument) => puis(appeler<number>('save_document_card', { p_id: id, p_version: version, p: { ...f, a_verifier: aVerifier(f, []) } }))
export interface ExerciceEnvoye { id?: string; epreuve: number; numero: string; libelle: string; titre: string; markdown: string; chapitres: string[]; corrige: string }
export const enregistrerTexte = (id: string, version: number, consignes: string, exercices: ExerciceEnvoye[]) => appeler<number>('save_document_text', { p_id: id, p_version: version, p_instructions: consignes, p_exercises: exercices })
export const revenir = (id: string, version: number, revision: number) => puis(appeler<number>('restore_document', { p_id: id, p_version: version, p_revision: revision }))
export const ajouterImage = (id: string, i: ImagePrete) => appeler<string>('add_document_image', { p_id: id, p: i })
export const agirDocument = (id: string, a: ActionDocument, motif = '') => puis(appeler<null>('document_action', { p_id: id, p_action: a, p_reason: motif }))

/** Ce qui reste à compléter sur la fiche. Recalculé à chaque enregistrement. */
export function aVerifier(f: FicheDocument, manquantes: string[]): string[] {
  return [!f.classes.length && 'classe à choisir', !f.matieres.length && 'matière à choisir', !['permission_granted', 'open_licence', 'public_domain', 'minara_owned'].includes(f.droits) || !f.preuve.trim() ? 'droits à vérifier' : '', manquantes.length && `${manquantes.length} image(s) absente(s)`].filter((x): x is string => !!x)
}
export type ActionDocument = 'envoyer' | 'commencer' | 'approuver_contenu' | 'approuver_droits' | 'refuser' | 'publier' | 'retirer' | 'reprendre'
export const NOMS: Record<ActionDocument, string> = { envoyer: 'Envoyer en relecture', commencer: 'Commencer la relecture', approuver_contenu: 'Approuver le contenu', approuver_droits: 'Approuver les droits', refuser: 'Demander une correction', publier: 'Publier', retirer: 'Retirer', reprendre: 'Remettre en brouillon' }
/** Les mêmes règles que document_action dans la base, pour ne montrer que les boutons utiles. */
export function actionsDocument(d: Pick<Dossier, 'etat' | 'auteurs'> & { genre: GenreDocument }, moi: Personne): ActionDocument[] {
  const auteur = d.auteurs.includes(moi.id), ecrit = peut(moi, PERMISSION[d.genre]), si = (p: Permission, ...a: ActionDocument[]) => (peut(moi, p) && !auteur ? a : [])
  switch (d.etat) {
    case 'draft': case 'rejected': return ecrit ? ['envoyer'] : []
    case 'submitted': return si('resource.review_pedagogy', 'commencer')
    case 'review_pedagogy': return si('resource.review_pedagogy', 'approuver_contenu', 'refuser')
    case 'review_rights': return si('resource.review_rights', 'approuver_droits', 'refuser')
    case 'approved': return si('resource.publish', 'publier')
    case 'published': return peut(moi, 'resource.publish') ? ['retirer'] : []
    case 'withdrawn': return ecrit ? ['reprendre'] : []
  }
}
export const modifiable = (d: Pick<Dossier, 'etat'> & { genre: GenreDocument }, moi: Personne) => (d.etat === 'draft' || d.etat === 'rejected') && peut(moi, PERMISSION[d.genre])

export interface Controle { bloque: string[]; attention: string[] }
/** Contrôle du texte. Bloquant : ce qu'un élève ne pourrait pas lire. */
export async function controler(genre: GenreDocument, consignes: string, exercices: { titre: string; markdown: string; corrige: string }[], images: string[]): Promise<Controle> {
  const { default: katex } = await import('katex'), { lireQuestion } = await import('@/data/documents'), r: Controle = { bloque: [], attention: [] }, connues = new Set(images)
  if (!exercices.length) r.bloque.push('Le document est vide.')
  const voir = (ou: string, t: string) => {
    if (!t.trim()) return
    const absentes = imagesDe(t).filter((n) => !connues.has(n)); if (absentes.length) r.bloque.push(`${ou} : image absente (${absentes.join(', ')}).`)
    const fausses = formulesDe(t).filter((f) => { try { katex.renderToString(f, { throwOnError: true, strict: false }); return false } catch { return true } }).length
    if (fausses) r.attention.push(`${ou} : ${fausses} formule(s) mal écrite(s).`)
    if ((t.replace(/\\\$/g, '').match(/\$/g) ?? []).length % 2) r.attention.push(`${ou} : un signe $ n’est pas fermé.`)
    const illisibles = (t.match(/\[illisible\]/g) ?? []).length; if (illisibles) r.attention.push(`${ou} : ${illisibles} passage(s) illisible(s).`)
  }
  voir('Consignes', consignes)
  exercices.forEach((e, i) => { const ou = e.titre || `Exercice ${i + 1}`; if (!e.markdown.trim()) r.bloque.push(`${ou} : texte vide.`); voir(ou, e.markdown); voir(`${ou}, corrigé`, e.corrige); if (genre === 'quiz' && !lireQuestion(e.markdown)) r.bloque.push(`${ou} : il faut au moins deux choix « - [ ] » et une seule bonne réponse « - [x] ».`) })
  return r
}
