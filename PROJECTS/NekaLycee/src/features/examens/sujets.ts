import { matiere } from '@/data'
import type { Ressource } from '@/data'
import { documentRef, documentsConnus, documentsDe, type DocumentRef, type Exercice, type ExerciceRef } from '@/data/documents'

// Un sujet est un document complet : examen, devoir ou composition. On répond exercice par exercice, avec l'énoncé entier sous les yeux.
const estSujet = (d: DocumentRef) => d.genre === 'examen' || d.genre === 'devoir'
export const estBac = (d: DocumentRef) => d.genre === 'examen'
export const sujet = (id: string | undefined) => { const d = documentRef(id); return d && estSujet(d) ? d : undefined }
export const sujetsDe = (classe: string) => documentsDe(classe).filter(estSujet)
/** Nom de la matière, dans la classe consultée s'il change d'une série à l'autre. */
export const nomMatiere = (d: DocumentRef, classe?: string) => matiere(d.matieres.find((m) => classe && m.startsWith(`${classe}-`)) ?? d.matieres[0])?.nom ?? 'Matière à préciser'
/** Une copie commencée sur une ancienne adresse appartient au même sujet. */
export const memeSujet = (examen: string, d: DocumentRef) => examen === d.id || d.anciens.includes(examen)
/** Un lien externe disparaît des listes dès que son sujet est recopié dans l'application. */
export const pasRecopie = (r: Ressource) => !r.url || !documentsConnus().some((d) => d.url === r.url)
export interface Etape<E extends ExerciceRef = ExerciceRef> { exercice: E; numero: number }
export const etapes = <E extends ExerciceRef>(s: { exercices: E[] }): Etape<E>[] => s.exercices.map((exercice, i) => ({ exercice, numero: i + 1 }))
export type { Exercice }
