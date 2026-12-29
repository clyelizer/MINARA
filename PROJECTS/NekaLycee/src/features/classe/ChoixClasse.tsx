import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CLASSES, NIVEAUX, matieresDe, pluriel, type Niveau } from '@/data'
import { modifierProfil, useClasse } from '@/store/profil'
import { Avis, EnTete, Icone } from '@/ui'

/** Même écran au premier lancement et pour changer de classe. */
export function ChoixClasse({ premiere }: { premiere?: boolean }) {
  const actuelle = useClasse()
  const aller = useNavigate()
  const [niveau, setNiveau] = useState<Niveau | null>(actuelle?.niveau ?? null)
  const [serie, setSerie] = useState<string | null>(actuelle?.id ?? null)
  const series = CLASSES.filter((c) => c.niveau === niveau)
  const choix = series.length === 1 ? series[0].id : series.some((s) => s.id === serie) ? serie : null
  const valider = () => { if (choix) { modifierProfil({ classe: choix }); if (!premiere) aller(-1) } }
  return (
    <div style={{ maxInlineSize: 560, marginInline: premiere ? 'auto' : undefined }}>
      {premiere && <p className="logo" style={{ marginBlockEnd: 24 }}>NekaLycee</p>}
      <EnTete titre={premiere ? 'Tu es en quelle classe ?' : 'Changer de classe'} sous={premiere ? 'Tu pourras changer à tout moment dans Réglages ou Mon espace.' : undefined} retour={premiere ? undefined : { vers: '/reglages', texte: 'Réglages' }} />
      <form className="pile-l" onSubmit={(e) => { e.preventDefault(); valider() }}>
        <fieldset className="pile"><legend className="sr">Classe</legend>
          {NIVEAUX.map((n) => <label key={n.id} className="choix"><input type="radio" name="niveau" checked={niveau === n.id} onChange={() => setNiveau(n.id)} /><strong>{n.nom}</strong></label>)}
        </fieldset>
        {series.length > 1 && <fieldset className="pile"><legend style={{ marginBlockEnd: 12 }}><h2>Ta série</h2></legend>
          {series.map((s) => { const n = matieresDe(s.id).length; return (
            <label key={s.id} className="choix"><input type="radio" name="serie" checked={choix === s.id} onChange={() => setSerie(s.id)} />
              <span><strong>{s.code === s.serie ? s.serie : `${s.code}, ${s.serie}`}</strong><small>{n ? `${pluriel(n, 'matière recensée', 'matières recensées')} pour l’instant` : 'Matières en cours de recensement'}</small></span></label>) })}
        </fieldset>}
        {!premiere && <Avis>Ta progression, tes notes et tes téléchargements de {actuelle?.nom} sont conservés. Tu les retrouves en revenant à cette classe.</Avis>}
        <div className="rangee"><button className="btn principal" disabled={!choix}>{premiere ? 'Commencer' : 'Enregistrer'}</button>
          {premiere && <Link className="btn discret" to="/palmares"><Icone nom="ranking" />Voir le palmarès des lycées</Link>}</div>
        {premiere && <p className="petit second">Mali. Gratuit, sans compte. Une initiative Minara.</p>}
      </form>
    </div>
  )
}
