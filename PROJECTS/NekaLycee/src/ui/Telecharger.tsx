import { useState } from 'react'
import type { Ressource } from '@/data'
import { useProfil } from '@/store/profil'
import { octets, poidsDe, retirer, telecharger, telechargeable, useTelechargements } from '@/store/telechargements'
import { Icone } from '.'
/** Télécharge un ou plusieurs documents ; le poids est annoncé avant. */
export function Telecharger({ ressources, texte = 'Télécharger' }: { ressources: Ressource[]; texte?: string }) {
  const { donnees } = useTelechargements()
  const classe = useProfil().classe ?? ''
  const [etat, set] = useState<'' | 'cours' | 'echec'>('')
  const utiles = ressources.filter(telechargeable)
  if (!utiles.length || !donnees) return null
  const reste = utiles.filter((r) => !donnees.some((t) => t.ressource === r.id))
  if (!reste.length) return <button type="button" className="btn" onClick={() => void Promise.all(utiles.map((r) => retirer(r.id)))}><Icone nom="trash" />Retirer du téléphone</button>
  return <><button type="button" className="btn" disabled={etat === 'cours'} onClick={() => { set('cours'); telecharger(reste.map((r) => r.id), classe).then(() => set(''), () => set('echec')) }}>
    <Icone nom="download-simple" />{etat === 'cours' ? 'Téléchargement…' : `${texte} (${octets(reste.reduce((s, r) => s + poidsDe(r), 0))})`}</button>
    {etat === 'echec' && <p role="alert" className="petit" style={{ color: 'var(--erreur)' }}>Le téléchargement a échoué. Vérifie le réseau et l’espace libre, puis réessaie.</p>}</>
}
