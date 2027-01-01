export type Niveau = '10E' | '11E' | 'TERM'
export interface Classe { id: string; niveau: Niveau; code: string; court: string; nom: string; serie: string }
export interface Chapitre { id: string; titre: string; themes: string[] }
export interface Module { id: string; titre: string; chapitres: Chapitre[] }
/** copie_programme : copie réhébergée d'un programme attribué au ministère. plateforme : thèmes relevés sur un site tiers. */
export type NatureReferentiel = 'copie_programme' | 'plateforme' | 'intitule_seul'
export interface Matiere { id: string; classe: string; nom: string; icone: string; nature: NatureReferentiel; sources: string[]; modules: Module[] }

export type SourceClasse = 'official' | 'independent_educational' | 'community'
export type Acces = 'free' | 'freemium' | 'account_required' | 'unknown'
/** 'assignment' : devoir ou composition de classe. 'exam' : sujet d'examen national. */
export type TypeRessource = 'programme' | 'course' | 'exercise' | 'assignment' | 'exam' | 'correction' | 'video' | 'platform'
export interface Ressource {
  id: string; titre: string; type: TypeRessource
  /** Vide : concerne toutes les classes. */
  classes: string[]; matieres: string[]; chapitres: string[]
  auteur: string; annees?: string
  /** Pays du programme suivi, seulement s'il n'est pas le Mali. */
  pays?: string
  source: SourceClasse; copie?: boolean; acces: Acces
  corrige: 'non' | 'oui' | 'origine_non_verifiee'
  controle: string
  /** Lien externe, ou contenu interne identifié par `interne`. Jamais les deux. */
  url?: string; interne?: string
  /** Contenu écrit pour essayer l'application : ni relu, ni publié. */
  demo?: boolean
  duree?: string
  /** Cours rédigé : le titre sous lequel ranger ses leçons. */
  groupe?: string
  /** Langue du document, si ce n'est pas le français. */
  langue?: string
  /** Corrigé publié à part, par le même site ou un autre. */
  urlCorrige?: string
  /** Poids du contenu interne, en octets. */
  octets?: number
}

export interface Epreuve { epreuve: string; matiere: string; coefficient: number; minutes: number }

/** Texte : $...$ délimite une formule en ligne. */
export type Bloc =
  | { t: 'titre' | 'p' | 'formule' | 'retenir' | 'definition' | 'attention'; texte: string }
  | { t: 'liste'; items: string[] }
  | { t: 'methode'; titre: string; etapes: string[] }
  | { t: 'tableau'; entetes: string[]; lignes: string[][] }
  | { t: 'exemple'; enonce: string; corrige: string[] }
  /** niveau : 1 application, 2 consolidation, 3 approfondissement. Sans corrigé : seulement dans une série recopiée de feuilles de TD ; doc : son numéro dans OCR_RESULTATS. */
  | { t: 'exercice'; niveau?: 1 | 2 | 3; titre?: string; enonce: string; questions?: string[]; figures?: Figure[]; doute?: string; doc?: string; corrige?: string | string[] }
export interface QuestionQuiz { q: string; choix: string[]; bonne: number; explication: string }
export interface Quiz { id: string; titre: string; chapitre?: string; questions: QuestionQuiz[] }
/** Un fichier de contenu/ : tout ce que l'équipe a rédigé pour une matière. */
export interface Lot { matiere: string; fiches: Fiche[]; quiz: Quiz[]; sujets?: SujetRedige[] }
export interface Figure { src: string; alt: string }
export interface TableauSujet { entetes: string[]; lignes: string[][] }
/** Sujet tel qu'écrit dans contenu/. Pour un sujet du bac : `source` dit d'où vient l'énoncé recopié. */
export interface SujetRedige { id: string; consignes?: string[]; annee?: number; source?: { nom: string; url: string }; exercices: { titre: string; enonce: string; formule?: string; figures?: Figure[]; tableaux?: TableauSujet[]; questions: { enonce: string; corrige: string[] }[] }[] }
export interface Fiche { id: string; ressource: string; titre: string; blocs: Bloc[]; a_verifier?: string[]; serie?: boolean }
