// Les contenus viennent de la base. Ce module garde en mémoire ce qui a été reçu ; il ne fait aucun appel réseau.
import type { Ressource, TypeRessource } from './types'

export type GenreDocument = 'lecon' | 'exercice' | 'quiz' | 'devoir' | 'examen'
export const GENRES: Record<GenreDocument, string> = { lecon: 'Leçon', exercice: 'Exercices', quiz: 'Quiz', devoir: 'Devoir ou composition', examen: 'Sujet d’examen' }
export interface ExerciceRef { id: string; titre: string; chapitres: string[]; corrige: boolean }
export interface DocumentRef {
  id: string; genre: GenreDocument; titre: string; classes: string[]; matieres: string[]; chapitres: string[]
  annee?: number; session?: string; minutes?: number; coefficient?: number; lycee?: string; origine?: string; url?: string
  /** Adresses du même contenu dans les anciennes versions de l'application. */
  anciens: string[]; corrigeDe?: string; version: number; publie: string; octets: number; exercices: ExerciceRef[]
}
export interface Exercice extends ExerciceRef { epreuve: number; libelle: string; markdown: string; solution: string }
export interface ImageDocument { id: string; nom: string; largeur: number; hauteur: number; description: string }
export interface Document extends DocumentRef { consignes: string; exercices: Exercice[]; images: ImageDocument[] }

const connus = new Map<string, DocumentRef>(), alias = new Map<string, string>(), abonnes = new Set<() => void>()
let version = 0, ressources: Ressource[] = []
const prevenir = () => {
  alias.clear(); for (const d of connus.values()) for (const a of d.anciens) alias.set(a, d.id)
  ressources = [...connus.values()].filter((d) => d.genre !== 'quiz').map(versRessource); version++; abonnes.forEach((f) => f())
}
export const abonner = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f) } }
export const versionDocuments = () => version
export const documentsConnus = () => [...connus.values()]
export const documentRef = (id: string | undefined) => (id ? connus.get(id) ?? connus.get(alias.get(id) ?? '') : undefined)
export const documentsDe = (classe: string) => documentsConnus().filter((d) => d.classes.includes(classe))
export const ressourcesDocuments = () => ressources

/** Remplace tout ce qui est connu pour une classe : un document retiré disparaît. */
export function poserClasse(classe: string, l: DocumentRef[]) {
  const ids = new Set(l.map((d) => d.id))
  for (const d of connus.values()) if (d.classes.includes(classe) && !ids.has(d.id)) connus.delete(d.id)
  for (const d of l) connus.set(d.id, d)
  prevenir()
}
export function poserDocument(d: DocumentRef) { connus.set(d.id, d); prevenir() }
export function oublierDocument(id: string) { if (connus.delete(id)) prevenir() }

const TYPE: Record<Exclude<GenreDocument, 'quiz'>, TypeRessource> = { lecon: 'course', exercice: 'exercise', devoir: 'assignment', examen: 'exam' }
function versRessource(d: DocumentRef): Ressource {
  return { id: d.id, titre: d.titre, type: TYPE[d.genre as keyof typeof TYPE], classes: d.classes, matieres: d.matieres, chapitres: [...new Set([...d.chapitres, ...d.exercices.flatMap((e) => e.chapitres)])], auteur: d.lycee ?? d.origine ?? 'Origine non précisée',
    ...(d.annee && { annees: String(d.annee) }), source: 'community', acces: 'free', corrige: d.exercices.some((e) => e.corrige) ? 'oui' : 'non', controle: d.publie, interne: d.id, octets: d.octets }
}

/** Question de quiz écrite en markdown : l'énoncé, puis « - [ ] choix » et « - [x] bonne réponse ». */
export interface Question { q: string; choix: string[]; bonne: number }
export function lireQuestion(markdown: string): Question | null {
  const choix: string[] = [], q: string[] = []; let bonnes: number[] = []
  for (const l of markdown.split('\n')) {
    const m = /^\s*[-*]\s*\[([ xX])\]\s*(.*)$/.exec(l)
    if (m) { if (m[1] !== ' ') bonnes = [...bonnes, choix.length]; choix.push(m[2].trim()) } else if (choix.length && l.trim()) choix[choix.length - 1] += `\n${l.trim()}`; else if (!choix.length) q.push(l)
  }
  return choix.length >= 2 && bonnes.length === 1 && q.join('').trim() ? { q: q.join('\n').trim(), choix, bonne: bonnes[0] } : null
}
