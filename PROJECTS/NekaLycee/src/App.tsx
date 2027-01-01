import { Component, Suspense, lazy, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigationType } from 'react-router-dom'
import { useContenus } from '@/store/contenus'
import { useClasse } from '@/store/profil'
import { Avis, Chargement, EnTete, Icone, Tiroir, Vide, type NomIcone } from '@/ui'
import { ChoixClasse } from '@/features/classe/ChoixClasse'
import { Accueil } from '@/features/accueil/Accueil'

const Cours = lazy(() => import('@/features/cours/routes'))
const Bibliotheque = lazy(() => import('@/features/bibliotheque/routes'))
const Examens = lazy(() => import('@/features/examens/routes'))
const Palmares = lazy(() => import('@/features/palmares/routes'))
const Espace = lazy(() => import('@/features/espace/routes'))
const Reglages = lazy(() => import('@/features/espace/Reglages'))
const Telechargements = lazy(() => import('@/features/espace/Telechargements'))
const Numeriser = lazy(() => import('@/features/numeriser/routes'))
const Equipe = lazy(() => import('@/features/equipe/routes'))
const Compte = lazy(() => import('@/features/compte/routes'))
const Apropos = lazy(() => import('@/features/accueil/Apropos'))

const PRINCIPAL: [string, string, NomIcone, string][] = [['/', 'Accueil', 'house', 'Accueil'], ['/cours', 'Mes cours', 'book-open', 'Cours'], ['/bibliotheque', 'Bibliothèque', 'books', 'Bibliothèque'], ['/examens', 'Examens', 'exam', 'Examens']]
const AUTRES: [string, string, NomIcone][] = [['/palmares', 'Palmarès', 'ranking'], ['/numeriser', 'Numériser', 'scan'], ['/telechargements', 'Téléchargements', 'download-simple'], ['/espace', 'Mon espace', 'user'], ['/reglages', 'Réglages', 'gear-six']]

class Barriere extends Component<{ children: ReactNode; cle: string }, { erreur: boolean }> {
  state = { erreur: false }
  static getDerivedStateFromError() { return { erreur: true } }
  componentDidUpdate(p: { cle: string }) { if (p.cle !== this.props.cle && this.state.erreur) this.setState({ erreur: false }) }
  render() {
    return this.state.erreur
      ? <><EnTete titre="Écran indisponible" /><Vide action={<button className="btn" onClick={() => location.reload()}><Icone nom="arrow-clockwise" />Réessayer</button>}>Cet écran n’a pas pu s’ouvrir. Si tu es hors connexion, il n’a peut-être jamais été chargé sur ce téléphone.</Vide></>
      : this.props.children
  }
}

function useEnLigne() {
  const [v, set] = useState(navigator.onLine)
  useEffect(() => { const f = () => set(navigator.onLine); addEventListener('online', f); addEventListener('offline', f); return () => { removeEventListener('online', f); removeEventListener('offline', f) } }, [])
  return v
}

export function App() {
  const c = useClasse()
  const { pathname } = useLocation()
  const type = useRef(useNavigationType())
  type.current = useNavigationType()
  useContenus(c?.id)
  const [menu, setMenu] = useState(false)
  const enLigne = useEnLigne()
  const contenu = useRef<HTMLElement>(null)
  const premier = useRef(true)
  useEffect(() => {
    setMenu(false)
    if (premier.current) { premier.current = false; return }
    if (type.current !== 'POP') scrollTo(0, 0)
    contenu.current?.querySelector('h1')?.focus({ preventScroll: true })
  }, [pathname]) // un filtre dans l'URL ne doit ni remonter la page ni déplacer le focus

  const publique = /^\/(palmares|a-propos|equipe|compte)/.test(pathname)
  // L'examen en cours masque la navigation.
  const plein = /^\/examens\/[^/]+\/composer/.test(pathname)
  const premiereVisite = !c && !publique

  const ecran = premiereVisite ? <ChoixClasse premiere /> : (
    <Barriere cle={pathname}>
      <Suspense fallback={<Chargement />}>
        <Routes>
          <Route path="/" element={<Accueil />} />
          <Route path="/classe" element={<ChoixClasse />} />
          <Route path="/cours/*" element={<Cours />} />
          <Route path="/bibliotheque/*" element={<Bibliotheque />} />
          <Route path="/examens/*" element={<Examens />} />
          <Route path="/palmares/*" element={<Palmares />} />
          <Route path="/espace/*" element={<Espace />} />
          <Route path="/reglages" element={<Reglages />} />
          <Route path="/telechargements" element={<Telechargements />} />
          <Route path="/numeriser/*" element={<Numeriser />} />
          <Route path="/equipe/*" element={<Equipe />} />
          <Route path="/compte" element={<Compte />} />
          <Route path="/a-propos" element={<Apropos />} />
          <Route path="/index.html" element={<Navigate to="/" replace />} />
          <Route path="*" element={<><EnTete titre="Page introuvable" /><Vide action={<Link className="btn" to="/">Aller à l’accueil</Link>}>Cette adresse ne correspond à aucun écran.</Vide></>} />
        </Routes>
      </Suspense>
    </Barriere>
  )
  if (plein || premiereVisite) return <main id="contenu" ref={contenu} style={{ marginInline: 'auto' }}>{ecran}</main>
  const dansMenu = AUTRES.some(([v]) => pathname.startsWith(v)) || pathname === '/compte'
  return (
    <div className="cadre">
      <a className="evitement" href="#contenu" onClick={(e) => { e.preventDefault(); contenu.current?.focus() }}>Aller au contenu</a>
      {!enLigne && <p className="bandeau" role="status">Hors connexion. Ce qui est enregistré sur ce téléphone reste disponible.</p>}
      <div className="corps-app">
        <aside className="colonne">
          <Link className="logo" to="/">NekaLycee</Link>
          <nav aria-label="Navigation principale"><ul>
            {[...PRINCIPAL.map(([v, t, i]) => [v, t, i] as const), ...AUTRES].map(([v, t, i]) => <li key={v}><NavLink to={v} end={v === '/'}>{({ isActive }) => <><Icone nom={i} plein={isActive} />{t}</>}</NavLink></li>)}
          </ul></nav>
          <Link className="init" to="/a-propos">Une initiative Minara</Link>
        </aside>
        <main id="contenu" ref={contenu} tabIndex={-1} style={{ outline: 'none' }}>{ecran}</main>
      </div>
      <nav className="barre" aria-label="Navigation principale"><ul>
        {PRINCIPAL.map(([v, , i, court]) => <li key={v}><NavLink to={v} end={v === '/'}>{({ isActive }) => <><Icone nom={i} plein={isActive} /><span>{court}</span></>}</NavLink></li>)}
        <li><button type="button" className={dansMenu ? 'actif' : ''} aria-haspopup="dialog" onClick={() => setMenu(true)}><Icone nom="list" /><span>Menu</span></button></li>
      </ul></nav>
      <Tiroir ouvert={menu} fermer={() => setMenu(false)} titre="Menu">
        <ul className="lignes">{AUTRES.map(([v, t, i]) => <li key={v} className="ligne"><Link to={v} onClick={() => setMenu(false)}><Icone nom={i} /><span className="txt"><strong>{t}</strong></span><Icone nom="caret-right" /></Link></li>)}</ul>
        <p className="petit" style={{ marginBlockStart: 16 }}><Link to="/a-propos" onClick={() => setMenu(false)}>Une initiative Minara</Link></p>
      </Tiroir>
      <MiseAJour />
    </div>
  )
}

/** Nouvelle version prête : l'élève choisit le moment, jamais de rechargement forcé. */
function MiseAJour() {
  const [prete, set] = useState<(() => void) | null>(null)
  useEffect(() => {
    if (import.meta.env.DEV || !('serviceWorker' in navigator)) return
    import('virtual:pwa-register').then(({ registerSW }) => { const maj = registerSW({ onNeedRefresh: () => set(() => () => void maj(true)) }) }, () => {})
  }, [])
  return prete && <div className="maj"><Avis icone="arrow-clockwise">Une nouvelle version est prête. <button className="btn discret" onClick={prete}>Mettre à jour</button></Avis></div>
}
