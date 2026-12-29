import { Suspense, lazy } from 'react'
// KaTeX n'est chargé que si une formule est présente à l'écran.
const Formule = lazy(() => import('./Formule'))
const F = ({ tex, bloc }: { tex: string; bloc?: boolean }) => <Suspense fallback={<span className="tex-brut">{tex}</span>}><Formule tex={tex} bloc={bloc} /></Suspense>
/** Texte avec formules en ligne délimitées par $...$ */
export const Texte = ({ children }: { children: string }) => <>{children.split(/\$([^$]+)\$/).map((s, i) => (i % 2 ? <F key={i} tex={s} /> : s))}</>
export const FormuleBloc = ({ tex }: { tex: string }) => <div className="formule" tabIndex={0} role="group" aria-label="Formule"><F tex={tex} bloc /></div>
