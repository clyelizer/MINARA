import type { ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import type { Document } from '@/data/documents'
import { useDocument } from '@/store/contenus'
import { Avis, Chargement, EnTete } from '@/ui'
import { Introuvable } from './FicheSujet'

/** Charge le sujet demandé, puis affiche la page. */
export function AvecTexte({ children }: { children: (s: Document) => ReactNode }) {
  const s = useDocument(useParams().id)
  if (s === undefined) return <Chargement />
  if (s === 'erreur') return <><EnTete titre="Sujet non chargé" retour={{ vers: '/examens', texte: 'Examens' }} /><Avis ton="erreur" icone="warning-circle">Ce sujet n’est pas encore sur ce téléphone. Connecte-toi à Internet et ouvre-le une fois : il restera ensuite disponible.</Avis></>
  if (!s || (s.genre !== 'examen' && s.genre !== 'devoir')) return <Introuvable />
  return <>{children(s)}</>
}
