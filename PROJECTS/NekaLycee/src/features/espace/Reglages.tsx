import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { change, db, TABLES } from '@/store/db'
import { modifierProfil, useProfil, type Theme } from '@/store/profil'
import { Avis, EnTete, Icone } from '@/ui'
import { LigneClasse } from './LigneClasse'

const THEMES: [Theme, string][] = [['clair', 'Clair'], ['sombre', 'Sombre'], ['systeme', 'Comme le téléphone']]
const MIENNES = ['progression', 'notes', 'favoris', 'tentatives'] as const
export default function Reglages() {
  const { theme, classe } = useProfil()
  const aller = useNavigate()
  const [demande, setDemande] = useState(false)
  const [echec, setEchec] = useState('')
  const exporter = async () => {
    try {
      const b = await db()
      const o: Record<string, unknown> = { application: 'NekaLycee', exporte_le: new Date().toISOString(), classe }
      for (const t of MIENNES) o[t] = await b.getAll(t)
      const a = document.createElement('a'); const u = URL.createObjectURL(new Blob([JSON.stringify(o, null, 2)], { type: 'application/json' }))
      a.href = u; a.download = 'nekalycee-mes-donnees.json'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 10000)
    } catch { setEchec('L’export a échoué. Réessaie.') }
  }
  const effacer = async () => {
    try { const b = await db(); for (const t of TABLES) { await b.clear(t); change(t) }
      for (const k of Object.keys(localStorage)) if (k.startsWith('nekalycee')) localStorage.removeItem(k)
      modifierProfil({ classe: null, theme: 'clair' }); aller('/', { replace: true }) } catch { setEchec('Les données n’ont pas pu être effacées. Réessaie.') }
  }
  return <><EnTete titre="Réglages" /><div className="pile-l" style={{ maxInlineSize: 640 }}>
    <LigneClasse />
    <fieldset className="pile"><legend style={{ marginBlockEnd: 12 }}><h2>Affichage</h2></legend>{THEMES.map(([v, t]) => <label key={v} className="choix"><input type="radio" name="theme" checked={theme === v} onChange={() => modifierProfil({ theme: v })} /><strong>{t}</strong></label>)}</fieldset>
    <section className="pile"><h2>Mes données</h2><p className="second">Progression, notes, favoris et réponses aux examens. Elles ne quittent pas cet appareil. Tes documents numérisés ne sont pas dans cet export : enregistre leur PDF depuis Numériser.</p>
      <div className="rangee"><button className="btn" onClick={() => void exporter()}><Icone nom="download-simple" />Exporter mes données</button>{!demande && <button className="btn danger" onClick={() => setDemande(true)}><Icone nom="trash" />Tout effacer</button>}</div>
      {demande && <div className="vide" role="alert"><p>Effacer ta progression, tes notes, tes favoris, tes réponses, tes téléchargements et tes documents numérisés, pour toutes les classes ? Cette action est définitive.</p><div className="rangee"><button className="btn danger" onClick={() => void effacer()}>Tout effacer</button><button className="btn" onClick={() => setDemande(false)}>Annuler</button></div></div>}
      {echec && <Avis ton="erreur" icone="warning-circle">{echec}</Avis>}</section>
  </div></>
}
