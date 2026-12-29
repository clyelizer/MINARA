import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import { useCallback, useEffect, useState } from 'react'

export interface EvenementProgression { id: string; chapitre: string; op: 'travaille' | 'annule'; le: number }
export interface Note { id: string; classe: string; ressource?: string; chapitre?: string; texte: string; modifie: number }
export interface Favori { ressource: string; ajoute: number }
export interface Tentative { id: string; examen: string; classe: string; mode: 'entrainement' | 'chrono'; debut: number; fin?: number; echeance?: number; reponses: Record<string, string>; autoevaluation?: Record<string, 'acquis' | 'a_revoir'>; position?: number }
export interface Telechargement { ressource: string; classe: string; octets: number; le: number; contenu: Blob | string }
export interface Envoi { id: string; type: string; charge: unknown; le: number }
export interface Signalement { reference: string; lycee: string; objet: string; message: string; nom: string; fonction: string; contact: string; etat: 'received' | 'under_review' | 'accepted' | 'rejected'; decision?: string; le: number }
export interface DocumentScanne { id: string; titre: string; classe: string; matiere?: string; cree: number; modifie: number; pages: string[] }
/** `source` : la photo réduite, gardée pour pouvoir recadrer. `rendu` : la page redressée, telle qu'elle entre dans le PDF. */
export interface PageScannee { id: string; document: string; source: Blob; coins: [number, number][]; rotation: number; mode: 'document' | 'gris' | 'photo'; rendu: Blob; largeur: number; hauteur: number }

interface Schema extends DBSchema {
  progression: { key: string; value: EvenementProgression; indexes: { chapitre: string } }
  notes: { key: string; value: Note }
  favoris: { key: string; value: Favori }
  tentatives: { key: string; value: Tentative; indexes: { examen: string } }
  telechargements: { key: string; value: Telechargement }
  envois: { key: string; value: Envoi }
  signalements: { key: string; value: Signalement }
  documents: { key: string; value: DocumentScanne }
  pages: { key: string; value: PageScannee; indexes: { document: string } }
  /** Espace libre pour les modules : clé préfixée par le nom du module, ex. « equipe:brouillons ». */
  divers: { key: string; value: unknown }
}
export type Table = 'progression' | 'notes' | 'favoris' | 'tentatives' | 'telechargements' | 'envois' | 'signalements' | 'divers' | 'documents' | 'pages'
export const TABLES: Table[] = ['progression', 'notes', 'favoris', 'tentatives', 'telechargements', 'envois', 'signalements', 'divers', 'documents', 'pages']

let promesse: Promise<IDBPDatabase<Schema>> | undefined
export const db = () => (promesse ??= openDB<Schema>('nekalycee', 2, {
  upgrade(d, ancienne) {
    if (ancienne < 2) {
      d.createObjectStore('documents', { keyPath: 'id' })
      d.createObjectStore('pages', { keyPath: 'id' }).createIndex('document', 'document')
    }
    if (ancienne >= 1) return
    d.createObjectStore('progression', { keyPath: 'id' }).createIndex('chapitre', 'chapitre')
    d.createObjectStore('notes', { keyPath: 'id' })
    d.createObjectStore('favoris', { keyPath: 'ressource' })
    d.createObjectStore('tentatives', { keyPath: 'id' }).createIndex('examen', 'examen')
    d.createObjectStore('telechargements', { keyPath: 'ressource' })
    d.createObjectStore('envois', { keyPath: 'id' })
    d.createObjectStore('signalements', { keyPath: 'reference' })
    d.createObjectStore('divers')
  },
  blocking(_a, _b, e) { (e.target as IDBDatabase).close(); promesse = undefined },
}))

const abonnes = new Map<Table, Set<() => void>>()
const canal = typeof BroadcastChannel !== 'undefined' && typeof window !== 'undefined' ? new BroadcastChannel('nekalycee') : undefined
if (canal) canal.onmessage = (e) => abonnes.get(e.data as Table)?.forEach((f) => f())
/** À appeler après chaque écriture : rafraîchit les écrans ouverts, y compris dans un autre onglet. */
export function change(t: Table) { abonnes.get(t)?.forEach((f) => f()); canal?.postMessage(t) }

/** Lecture réactive. `undefined` pendant le chargement, `erreur` si la base locale est inaccessible. */
export function useLecture<T>(table: Table, lire: () => Promise<T>, deps: unknown[] = []) {
  const [etat, set] = useState<{ donnees?: T; erreur?: unknown }>({})
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const recharger = useCallback(() => { lire().then((donnees) => set({ donnees }), (erreur) => set({ erreur })) }, deps)
  useEffect(() => {
    recharger()
    const s = abonnes.get(table) ?? new Set(); abonnes.set(table, s); s.add(recharger)
    return () => { s.delete(recharger) }
  }, [table, recharger])
  return { ...etat, recharger }
}
export const nouvelId = () => crypto.randomUUID()
