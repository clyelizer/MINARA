import { useSearchParams } from 'react-router-dom'
import { CLASSES, classe, NIVEAUX } from '@/data'
import { useClasse } from '@/store/profil'
/** Consulter une autre classe sans changer la sienne : la classe consultée vit dans l'URL. */
export function useClasseVue() {
  const mienne = useClasse()!
  const [p] = useSearchParams()
  return classe(p.get('classe')) ?? mienne
}
export function VoirClasse() {
  const mienne = useClasse()!
  const vue = useClasseVue()
  const [p, set] = useSearchParams()
  return (
    <label className="champ" style={{ inlineSize: 'min(100%, 440px)' }}><span>Classe affichée</span>
      <select className="saisie" value={vue.id} onChange={(e) => { const q = new URLSearchParams(p); if (e.target.value === mienne.id) q.delete('classe'); else q.set('classe', e.target.value); q.delete('matiere'); set(q, { replace: true }) }}>
        {NIVEAUX.map((n) => <optgroup key={n.id} label={n.nom}>{CLASSES.filter((c) => c.niveau === n.id).map((c) => <option key={c.id} value={c.id}>{c.nom}{c.id === mienne.id ? ' (ma classe)' : ''}</option>)}</optgroup>)}
      </select></label>
  )
}
