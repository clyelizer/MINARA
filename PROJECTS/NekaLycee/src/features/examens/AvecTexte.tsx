import { useEffect, useState, type ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import { Avis, Chargement, EnTete } from '@/ui'
import { Introuvable } from './FicheSujet'
import { chargerSujet, sujet, type Sujet } from './sujets.demo'

/** Charge les énoncés du sujet demandé, puis affiche la page. */
export function AvecTexte({ children }: { children: (s: Sujet) => ReactNode }) {
  const { id } = useParams()
  const plan = sujet(id)
  const [s, setS] = useState<Sujet | null>()
  useEffect(() => { let vif = true; setS(undefined); if (id) chargerSujet(id).then((x) => { if (vif) setS(x ?? null) }, () => { if (vif) setS(null) }); return () => { vif = false } }, [id])
  if (!plan) return <Introuvable />
  if (s === undefined) return <Chargement />
  if (s === null) return <><EnTete titre={plan.titre} retour={{ vers: '/examens', texte: 'Examens' }} /><Avis ton="erreur" icone="warning-circle">Ce sujet n’est pas encore sur ce téléphone. Connecte-toi à Internet et ouvre-le une fois : il restera ensuite disponible.</Avis></>
  return <>{children(s)}</>
}
