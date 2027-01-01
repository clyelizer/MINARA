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
  duree?: string
  /** Langue du document, si ce n'est pas le français. */
  langue?: string
  /** Corrigé publié à part, par le même site ou un autre. */
  urlCorrige?: string
  /** Poids du contenu interne, en octets. */
  octets?: number
}

export interface Epreuve { epreuve: string; matiere: string; coefficient: number; minutes: number }
