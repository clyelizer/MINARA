import { useId, useMemo, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Avis, Icone, type NomIcone } from '@/ui'
import { construire, pct, points, type CodeDistinction, type Ligne, type Resultat, type Statut } from './calcul'
import { LYCEES, SESSIONS, resultatsPour, type Vue } from './donnees.demo'
import './palmares.css'

export const STATUTS: Record<Statut, string> = { public: 'Public', prive: 'Privé', communautaire: 'Communautaire', confessionnel: 'Confessionnel', technique: 'Technique' }
export const statutDe = (s: Statut | null) => (s ? STATUTS[s] : 'Statut à vérifier')
const VUES: [Vue, string][] = [['classement', 'Classement'], ['effectifs', 'Effectifs'], ['annuaire', 'Annuaire']]
const DISTINCTIONS: Record<CodeDistinction, [string, NomIcone]> = { top10_national: ['Top 10 national', 'medal'], best_progress: ['Meilleure progression', 'trend-up'], science_hub: ['Pôle scientifique', 'flask'] }

const memo = new Map<string, Ligne[]>()
function charger(vue: Vue, session: number) {
  const cle = `${vue}|${session}`
  if (!memo.has(cle)) memo.set(cle, construire(LYCEES, resultatsPour(vue), session))
  return memo.get(cle)!
}
/** Contexte lu dans l'URL et conservé d'un écran à l'autre : session et situation de démonstration. */
export function usePalmares() {
  const [p, setP] = useSearchParams()
  const vue = VUES.find(([v]) => v === p.get('vue'))?.[0] ?? 'classement'
  const session = SESSIONS.find((s) => String(s) === p.get('session')) ?? SESSIONS[0]
  const lignes = useMemo(() => charger(vue, session), [vue, session])
  const regler = (o: Record<string, string | null | undefined>) => setP((avant) => {
    const q = new URLSearchParams(avant)
    for (const [k, v] of Object.entries(o)) if (v) q.set(k, v); else q.delete(k)
    return q
  }, { replace: true, preventScrollReset: true })
  const lien = (chemin: string, plus: Record<string, string> = {}) => {
    const q = new URLSearchParams(plus)
    if (vue !== 'classement') q.set('vue', vue)
    if (session !== SESSIONS[0]) q.set('session', String(session))
    return `/palmares${chemin}${q.size ? `?${q.toString().replaceAll('%2C', ',')}` : ''}`
  }
  return { p, vue, session, lignes, regler, lien }
}
export type Contexte = ReturnType<typeof usePalmares>

export function Demo({ c }: { c: Contexte }) {
  return <div className="pal-demo"><p>Données de démonstration : lycées et chiffres fictifs.</p>
    <label>Situation montrée
      <select className="saisie" value={c.vue} onChange={(e) => c.regler({ vue: e.target.value === 'classement' ? null : e.target.value, tri: null, n: null })}>{VUES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
    </label></div>
}
export function ChoixSession({ c }: { c: Contexte }) {
  return <label className="pal-session"><Icone nom="calendar-blank" />Session
    <select className="saisie" value={c.session} onChange={(e) => c.regler({ session: e.target.value === String(SESSIONS[0]) ? null : e.target.value, tri: null, n: null })}>{SESSIONS.map((s) => <option key={s}>{s}</option>)}</select></label>
}

export function Provenance({ r }: { r: Resultat }) {
  const ok = r.source === 'official_cnece' && r.confirme !== null
  const [icone, texte]: [NomIcone, string] = ok
    ? r.methode === 'published' ? ['seal-check', `Source officielle, session ${r.session}`] : ['calculator', `Calculé d’après une liste officielle, session ${r.session}`]
    : ['warning-circle', { official_cnece: 'En attente de confirmation', press_reported: 'Rapporté par la presse, non vérifié', school_submitted: 'Déclaré par le lycée, non vérifié', unverified: 'Donnée non vérifiée' }[r.source]]
  return <span className={`prov ${ok ? 'ok' : 'at'}`}><Icone nom={icone} />{texte}</span>
}

const Barre = ({ v }: { v: number }) => <span className="pal-barre" aria-hidden="true"><i style={{ inlineSize: `${v}%` }} /></span>
export function Series({ l }: { l: Ligne }) {
  if (!l.series.length) return <p className="second petit">Résultats par série non disponibles.</p>
  const max = Math.max(1, ...l.series.map((s) => s.admis ?? 0))
  return <><ul className="pal-table">{l.series.map((s) => <li key={s.code}><strong>{s.code}</strong>
    {s.masquee ? <span className="large">Masqué, effectif trop petit</span>
      : s.taux !== null ? <><Barre v={s.taux} /><span className="n">{pct(s.taux)}</span><span className="q">{s.admis} sur {s.candidats}</span></>
        : <><Barre v={(100 * s.admis!) / max} /><span className="n">{s.admis}</span><span className="q">admis</span></>}</li>)}</ul>
    {l.series.some((s) => s.masquee) && <p className="second petit">Les très petites séries sont masquées pour ne révéler le résultat de personne.</p>}</>
}
export function Evolution({ l }: { l: Ligne }) {
  if (!l.historique.length) return <p className="second petit">Aucune session connue.</p>
  const max = Math.max(1, ...l.historique.map((h) => h.admis ?? 0))
  return <ul className="pal-table">{l.historique.map((h) => <li key={h.session}><strong>{h.session}</strong>
    <Barre v={h.taux ?? (100 * (h.admis ?? 0)) / max} /><span className="n">{h.taux !== null ? pct(h.taux) : h.admis}</span>
    <span className="q">{h.points !== null ? points(h.points).replace(/ points?$/, ' pt') : h.taux === null ? 'admis' : ''}</span></li>)}</ul>
}
export const Distinctions = ({ l }: { l: Ligne }) => <ul className="pal-dis">{l.distinctions.map((d) => <li key={d.code}><Icone nom={DISTINCTIONS[d.code][1]} /><span><strong>{DISTINCTIONS[d.code][0]}</strong><span className="second">{d.base}</span></span></li>)}</ul>

const dateFr = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
/** En démonstration, « Ouvrir la source » explique qu'il n'y a pas de document au lieu d'inventer un lien. */
export function Origine({ l, c }: { l: Ligne; c: Contexte }) {
  const [vu, setVu] = useState(false)
  const id = useId()
  const r = l.resultat
  return <><p className="second petit">{r ? <>Document fictif, session {r.session}. {r.confirme ? `Confirmé le ${dateFr(r.confirme)} par une seconde personne.` : 'Jamais confirmé par une source officielle.'} {l.motif}</> : 'Aucun résultat confirmé pour cette session.'}</p>
    <p className="pal-liens">{r && <button type="button" aria-expanded={vu} aria-controls={id} onClick={() => setVu(!vu)}>Ouvrir la source</button>}<Link to={c.lien(`/signaler/${l.lycee.slug}`)}>Signaler une erreur</Link></p>
    <div id={id} role="status">{vu && <Avis>Ce lycée est fictif : il n’existe aucun document à ouvrir. Avec de vraies données, ce lien mène à la page officielle.</Avis>}</div></>
}

export function Details({ l, c }: { l: Ligne; c: Contexte }) {
  return <div className="pal-det">
    {l.etat !== 1 && <><section><h4>Résultats par série</h4><Series l={l} /></section><section><h4>Évolution</h4><Evolution l={l} /></section></>}
    {l.distinctions.length > 0 && <section className="toute"><h4>Distinctions</h4><Distinctions l={l} /></section>}
    <section className="toute"><h4>D’où viennent ces chiffres</h4><Origine l={l} c={c} /></section>
    <div className="pal-actions toute"><Link className="btn" to={c.lien('/comparer', { l: l.lycee.slug })}><Icone nom="arrows-left-right" />Comparer</Link><Link className="btn principal" to={c.lien(`/lycee/${l.lycee.slug}`)}>Voir la fiche complète</Link></div>
  </div>
}

export interface Portee { nom: string; rang: number; taux: number; admis: number | null; candidats: number | null }
export function Resume({ l, portee, titre, children }: { l: Ligne; portee?: Portee; titre: ReactNode; children?: ReactNode }) {
  const r = l.resultat
  const rang = portee?.rang ?? l.rang, taux = portee?.taux ?? l.taux
  const admis = portee ? portee.admis : r?.admis, candidats = portee ? portee.candidats : r?.candidats
  return <>
    <div className="pal-marge">{rang !== null ? <><span className="pal-rang">{rang}</span><span className="pal-rang-l">rang<br />{portee?.nom ?? 'national'}</span></> : l.etat === 'hors_rang' && <span className="pal-rang-l">hors<br />rang</span>}</div>
    <div className="pal-corps">{titre}<p className="pal-lieu">{l.lycee.commune}, {l.lycee.academie}</p>
      {l.etat === 1 || !r ? <><p className="pal-mes pal-sans">Résultats non disponibles</p><p className="pal-eff">{statutDe(l.lycee.statut)}</p></> : <>
        <div className="pal-mes">
          {taux !== null ? <p className="pal-taux"><strong>{pct(taux)}</strong><span>de réussite</span></p> : <p className="pal-taux"><strong>{admis}</strong><span>admis</span></p>}
          <p className="pal-eff">{taux !== null && <><strong>{admis}</strong> admis{candidats !== null && candidats !== undefined && ` sur ${candidats}`}<br /></>}{statutDe(l.lycee.statut)}</p>
        </div><Provenance r={r} /></>}
      {children}</div></>
}
/** Dans la liste, la carte se déplie sur place. Dans un rail, le même contenu s'ouvre dans un tiroir. */
export function Carte({ l, c, portee, ouverte, basculer, dansRail }: { l: Ligne; c: Contexte; portee?: Portee; ouverte?: boolean; basculer: (b: HTMLButtonElement) => void; dansRail?: boolean }) {
  const id = useId()
  return <li className={`pal-carte${ouverte ? ' ouverte' : ''}`}><article>
    <Resume l={l} portee={portee} titre={<h3 className="pal-nom" title={l.lycee.nom}><button type="button" className="pal-ouvre" {...(dansRail ? { 'aria-haspopup': 'dialog' as const } : { 'aria-expanded': !!ouverte, 'aria-controls': id })} onClick={(e) => basculer(e.currentTarget)}>{l.lycee.nom}</button></h3>} />
    <button type="button" className="pal-plus" data-slug={dansRail ? undefined : l.lycee.slug} aria-label={`${ouverte ? 'Réduire' : 'Détails'} : ${l.lycee.nom}`} {...(dansRail ? { 'aria-haspopup': 'dialog' as const } : { 'aria-expanded': !!ouverte, 'aria-controls': id })} onClick={(e) => basculer(e.currentTarget)}>
      <Icone nom={ouverte ? 'minus' : 'plus'} />{ouverte ? 'Réduire' : 'Détails'}</button>
  </article>{!dansRail && <div id={id} hidden={!ouverte}>{ouverte && <Details l={l} c={c} />}</div>}</li>
}
