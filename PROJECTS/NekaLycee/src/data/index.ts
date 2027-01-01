import brut from './referentiel.json'
import bac from './epreuves.json'
import { documentRef, documentsConnus, ressourcesDocuments } from './documents'
import { RESSOURCES } from './ressources'
import type { Chapitre, Classe, Epreuve, Matiere, Module, Niveau, Ressource, SourceClasse, TypeRessource } from './types'

export * from './types'
export const CLASSES = brut.classes as Classe[]
export const MATIERES = brut.matieres as unknown as Matiere[]
export const NIVEAUX: { id: Niveau; nom: string }[] = [{ id: '10E', nom: '10e' }, { id: '11E', nom: '11e' }, { id: 'TERM', nom: 'Terminale' }]

const parClasse = new Map(CLASSES.map((c) => [c.id, c]))
const parMatiere = new Map(MATIERES.map((m) => [m.id, m]))
export interface Lieu { matiere: Matiere; module: Module; chapitre: Chapitre }
const parChapitre = new Map<string, Lieu>()
for (const matiere of MATIERES) for (const module of matiere.modules) for (const chapitre of module.chapitres) parChapitre.set(chapitre.id, { matiere, module, chapitre })
const parRessource = new Map(RESSOURCES.map((r) => [r.id, r]))

export const classe = (id: string | null | undefined) => (id ? parClasse.get(id) : undefined)
export const matiere = (id: string | undefined) => (id ? parMatiere.get(id) : undefined)
export const chapitre = (id: string | undefined) => (id ? parChapitre.get(id) : undefined)
export const ressource = (id: string | undefined) => (id ? parRessource.get(id) ?? ressourcesDocuments().find((r) => r.id === documentRef(id)?.id) : undefined)
/** Les liens du catalogue, et les documents reçus de la base. */
export const toutesRessources = (): Ressource[] => [...ressourcesDocuments(), ...RESSOURCES]
export const matieresDe = (classeId: string) => MATIERES.filter((m) => m.classe === classeId)
export const chapitresDe = (m: Matiere) => m.modules.flatMap((x) => x.chapitres)
export const ressourcesDeClasse = (classeId: string): Ressource[] => toutesRessources().filter((r) => r.classes.length === 0 || r.classes.includes(classeId))
export const ressourcesDeMatiere = (id: string) => toutesRessources().filter((r) => r.matieres.includes(id))
export const ressourcesDeChapitre = (id: string) => toutesRessources().filter((r) => r.chapitres.includes(id))

/** Cours, sujets et vidéos qui concernent toute la classe, sans matière précise. Les sites restent dans la bibliothèque. */
export const ressourcesCommunes = (classeId: string) => toutesRessources().filter((r) => !r.matieres.length && r.type !== 'platform' && r.classes.includes(classeId))
/** Épreuves écrites du bac, selon l'arrêté de 2014. Vide en 10e et en 11e. */
export const TEXTE_BAC = bac.texte
export const epreuvesDe = (classeId: string): Epreuve[] => (bac.series as Record<string, Epreuve[]>)[classeId] ?? []
export const epreuvesDeMatiere = (m: Matiere) => epreuvesDe(m.classe).filter((e) => e.matiere === m.id)

export interface QuizRef { id: string; titre: string; matieres: string[]; chapitres: string[]; questions: number }
export const lesQuiz = (): QuizRef[] => documentsConnus().filter((d) => d.genre === 'quiz').map((d) => ({ id: d.id, titre: d.titre, matieres: d.matieres, chapitres: d.chapitres, questions: d.exercices.length }))

export const TYPES: Record<TypeRessource, string> = {
  programme: 'Programme', course: 'Cours', exercise: 'Exercices', assignment: 'Devoir ou composition',
  exam: 'Sujet du bac', correction: 'Corrigé', video: 'Vidéo', platform: 'Site',
}
export const SOURCES: Record<SourceClasse, string> = {
  official: 'Source officielle', independent_educational: 'Source éducative indépendante', community: 'Source communautaire',
}
/** Comparaison tolérante : accents, casse et ponctuation ignorés. */
export const normaliser = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/gi, 'oe').toLowerCase().replace(/[^a-z0-9ɛɔɲŋ]+/g, ' ').trim()
export const pluriel = (n: number, un: string, plusieurs = un + 's') => `${n.toLocaleString('fr-FR')} ${n < 2 ? un : plusieurs}`
