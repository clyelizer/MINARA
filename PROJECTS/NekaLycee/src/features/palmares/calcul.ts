import { normaliser } from '@/data'

// Règles du § 3.3 du cahier des charges. Seuils réglables par pays.
export const SEUIL_RANG = 30
export const SEUIL_MASQUE = 5
export const SEUIL_RAIL = 10

export type SourceType = 'official_cnece' | 'press_reported' | 'school_submitted' | 'unverified'
export type Statut = 'public' | 'prive' | 'communautaire' | 'confessionnel' | 'technique'
export interface Lycee { slug: string; nom: string; sigle?: string; commune: string; region: string; academie: string; statut: Statut | null }
export interface Mentions { excellent: number; tresBien: number; bien: number; assezBien: number; passable: number }
export interface SerieBrute { code: string; candidats: number | null; admis: number }
export interface Resultat {
  lycee: string; session: number
  source: SourceType; methode: 'published' | 'computed_from_official_list'
  /** Date de confirmation par une seconde personne. */
  confirme: string | null
  inscrits: number | null; /** Candidats présents. */ candidats: number | null; admis: number | null
  tauxPublie: number | null; rangOfficiel: number | null
  mentions: Mentions | null; series: SerieBrute[]
  /** Un signalement plausible est en cours d'examen. */
  suspendu?: boolean
}
export type Etat = 1 | 2 | 3 | 'hors_rang'
export interface Serie { code: string; masquee: boolean; candidats: number | null; admis: number | null; taux: number | null }
export interface Annee { session: number; taux: number | null; admis: number | null; classable: boolean; source: SourceType; points: number | null }
export type CodeDistinction = 'top10_national' | 'best_progress' | 'science_hub'
export interface Distinction { code: CodeDistinction; base: string }
export interface Ligne {
  lycee: Lycee; resultat: Resultat | null; etat: Etat
  taux: number | null; rang: number | null; rangAcademie: number | null
  /** Pourquoi un résultat publié n'a pas de rang. */
  motif: string | null
  series: Serie[]; mentions: Mentions | null; historique: Annee[]; points: number | null; distinctions: Distinction[]
}

const deux = (x: number) => Math.round(x * 100) / 100
const quotient = (admis: number | null, candidats: number | null) => (admis !== null && candidats !== null && candidats > 0 ? deux((100 * admis) / candidats) : null)

/** Un taux publié prime sur un taux calculé. Le nombre d'inscrits ne sert jamais de dénominateur. */
export const tauxDe = (r: Resultat) => r.tauxPublie ?? quotient(r.admis, r.candidats)

export const estClassable = (r: Resultat | null | undefined): boolean =>
  !!r && r.source === 'official_cnece' && r.confirme !== null && !r.suspendu && tauxDe(r) !== null && (r.candidats ?? 0) >= SEUIL_RANG

export function etatDe(r: Resultat | null | undefined): Etat {
  if (!r || (tauxDe(r) === null && r.admis === null)) return 1
  if (estClassable(r)) return 3
  if (r.source === 'official_cnece' && r.confirme !== null && tauxDe(r) === null) return 2
  return 'hors_rang'
}
export function motifHorsRang(r: Resultat | null | undefined): string | null {
  if (!r || etatDe(r) === 1 || estClassable(r)) return null
  if (r.suspendu) return 'Rang suspendu pendant l’examen d’un signalement.'
  if (r.source !== 'official_cnece') return 'Hors rang : seuls les résultats officiels confirmés sont classés.'
  if (r.confirme === null) return 'Hors rang : résultat en attente de confirmation.'
  if (tauxDe(r) === null) return 'Ni taux ni rang : le nombre de candidats présents n’est pas connu.'
  if (r.candidats === null) return 'Hors rang : le nombre de candidats présents n’est pas connu.'
  return `Hors rang : moins de ${SEUIL_RANG} candidats présents.`
}

/** Même rang en cas d'égalité, puis rang suivant sauté : 1, 2, 2, 4. */
export function rangs<T>(elements: T[], valeur: (e: T) => number): Map<T, number> {
  const tri = [...elements].sort((a, b) => valeur(b) - valeur(a))
  const m = new Map<T, number>()
  tri.forEach((e, i) => m.set(e, i > 0 && valeur(tri[i - 1]) === valeur(e) ? m.get(tri[i - 1])! : i + 1))
  return m
}

/** Masque les séries de moins de 5 candidats. Si une seule est masquée, la plus petite des autres l'est aussi. */
export function masquerSeries(series: SerieBrute[], seuil = SEUIL_MASQUE): Serie[] {
  const taille = (s: SerieBrute) => s.candidats ?? s.admis
  const caches = new Set(series.filter((s) => taille(s) < seuil))
  if (caches.size === 1) {
    const autres = series.filter((s) => !caches.has(s)).sort((a, b) => taille(a) - taille(b) || a.code.localeCompare(b.code))
    if (autres[0]) caches.add(autres[0])
  }
  return series.map((s) => caches.has(s)
    ? { code: s.code, masquee: true, candidats: null, admis: null, taux: null }
    : { code: s.code, masquee: false, candidats: s.candidats, admis: s.admis, taux: quotient(s.admis, s.candidats) })
}

/** Écart en points : sessions consécutives, même type de source, toutes deux classables. */
export function evolution(avant: Resultat | undefined, apres: Resultat | null | undefined): number | null {
  if (!avant || !apres || !estClassable(avant) || !estClassable(apres) || apres.session !== avant.session + 1 || avant.source !== apres.source) return null
  return deux(tauxDe(apres)! - tauxDe(avant)!)
}

const SCIENCES = ['TSE', 'TSExp']
function tauxSciences(r: Resultat): number | null {
  const s = r.series.filter((x) => SCIENCES.includes(x.code))
  if (!s.length || s.some((x) => x.candidats === null)) return null
  const c = s.reduce((n, x) => n + x.candidats!, 0)
  return c >= SEUIL_RANG ? quotient(s.reduce((n, x) => n + x.admis, 0), c) : null
}

export function construire(lycees: Lycee[], resultats: Resultat[], session: number): Ligne[] {
  const index = new Map(resultats.map((r) => [`${r.lycee}|${r.session}`, r]))
  const lire = (slug: string, an: number) => index.get(`${slug}|${an}`)
  const sessions = [...new Set(resultats.map((r) => r.session))].filter((a) => a <= session).sort((a, b) => b - a)
  const lignes = lycees.map((lycee): Ligne => {
    const r = lire(lycee.slug, session) ?? null
    const historique = sessions.flatMap((an): Annee[] => {
      const x = lire(lycee.slug, an)
      return x && etatDe(x) !== 1 ? [{ session: an, taux: tauxDe(x), admis: x.admis, classable: estClassable(x), source: x.source, points: evolution(lire(lycee.slug, an - 1), x) }] : []
    })
    return {
      lycee, resultat: r, etat: etatDe(r), taux: r && tauxDe(r), rang: null, rangAcademie: null, motif: motifHorsRang(r),
      series: r ? masquerSeries(r.series) : [], mentions: r && (r.admis ?? 0) >= SEUIL_MASQUE ? r.mentions : null,
      historique, points: evolution(lire(lycee.slug, session - 1), r), distinctions: [],
    }
  })
  const classes = lignes.filter((l) => l.etat === 3)
  for (const [l, n] of rangs(classes, (x) => x.taux!)) l.rang = n
  const academies = new Map<string, Ligne[]>()
  for (const l of classes) academies.set(l.lycee.academie, [...(academies.get(l.lycee.academie) ?? []), l])
  for (const groupe of academies.values()) {
    for (const [l, n] of rangs(groupe, (x) => x.taux!)) l.rangAcademie = n
    const hausses = groupe.filter((l) => (l.points ?? 0) > 0)
    const max = Math.max(...hausses.map((l) => l.points!))
    for (const l of hausses) if (l.points === max) l.distinctions.push({ code: 'best_progress', base: `Plus forte hausse de son académie : ${points(max)}.` })
  }
  for (const l of classes) if (l.rang! <= 10) l.distinctions.unshift({ code: 'top10_national', base: `Rang national ${l.rang}, calculé sur ${classes.length} lycées.` })
  const sciences = classes.filter((l) => tauxSciences(l.resultat!) !== null)
  const limite = Math.ceil(sciences.length / 10)
  for (const [l, n] of rangs(sciences, (x) => tauxSciences(x.resultat!)!)) if (n <= limite) l.distinctions.push({ code: 'science_hub', base: 'Dans les 10 % de tête sur TSE et TSExp réunies.' })
  return lignes
}

export interface Tete { ligne: Ligne; rang: number; taux: number; admis: number | null; candidats: number | null }
/** Classement d'un périmètre. Vide tant que 10 lycées au moins ne sont pas classables. */
export function tete(lignes: Ligne[], perimetre: { serie?: string; academie?: string } = {}): Tete[] {
  const base = lignes.filter((l) => l.etat === 3 && (!perimetre.academie || l.lycee.academie === perimetre.academie))
  const pts = base.flatMap((ligne) => {
    if (!perimetre.serie) return [{ ligne, taux: ligne.taux!, admis: ligne.resultat!.admis, candidats: ligne.resultat!.candidats }]
    const s = ligne.series.find((x) => x.code === perimetre.serie)
    return s && s.taux !== null && s.candidats! >= SEUIL_RANG ? [{ ligne, taux: s.taux, admis: s.admis, candidats: s.candidats }] : []
  })
  if (pts.length < SEUIL_RAIL) return []
  const r = rangs(pts, (p) => p.taux)
  return pts.map((p) => ({ ...p, rang: r.get(p)! })).sort((a, b) => a.rang - b.rang || alpha(a.ligne, b.ligne))
}

/** Distance d'édition avec transposition, abandonnée au-delà de `max`. */
export function distance(a: string, b: string, max = 2): number {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let p2: number[] = [], p = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const c = [i]
    for (let j = 1; j <= b.length; j++) {
      c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1)
    }
    if (Math.min(...c) > max) return max + 1
    p2 = p; p = c
  }
  return p[b.length]
}
/** Accents ignorés. Les fautes ne sont tolérées que si aucune correspondance exacte n'existe. */
export function rechercher(lignes: Ligne[], q: string): Ligne[] {
  const mots = normaliser(q).split(' ').filter(Boolean)
  if (!mots.length) return lignes
  const textes = lignes.map((l) => normaliser([l.lycee.nom, l.lycee.sigle, l.lycee.commune, l.lycee.academie].filter(Boolean).join(' ')).split(' '))
  const exact = lignes.filter((_, i) => mots.every((m) => textes[i].some((t) => (m.length < 3 ? t.startsWith(m) : t.includes(m)))))
  if (exact.length) return exact
  const proche = (m: string, t: string) => {
    if (t.startsWith(m)) return true
    const max = m.length >= 8 ? 2 : m.length >= 4 ? 1 : 0
    return max > 0 && (distance(m, t, max) <= max || distance(m, t.slice(0, m.length), max) <= max)
  }
  return lignes.filter((_, i) => mots.every((m) => textes[i].some((t) => proche(m, t))))
}

export interface Filtres { academie?: string; region?: string; ville?: string; statut?: string; serie?: string }
export const filtrer = (lignes: Ligne[], f: Filtres) => lignes.filter((l) =>
  (!f.academie || l.lycee.academie === f.academie) && (!f.region || l.lycee.region === f.region) && (!f.ville || l.lycee.commune === f.ville) &&
  (!f.statut || (l.lycee.statut ?? 'inconnu') === f.statut) && (!f.serie || l.series.some((s) => s.code === f.serie)))

export type Tri = 'taux' | 'admis' | 'progression' | 'alpha'
const alpha = (a: Ligne, b: Ligne) => a.lycee.nom.localeCompare(b.lycee.nom, 'fr')
export function trisPossibles(lignes: Ligne[]): Record<Tri, boolean> {
  return { taux: lignes.some((l) => l.etat === 3), admis: lignes.some((l) => l.resultat?.admis != null), progression: lignes.some((l) => l.points !== null), alpha: true }
}
export const triParDefaut = (lignes: Ligne[]): Tri => { const p = trisPossibles(lignes); return p.taux ? 'taux' : p.admis ? 'admis' : 'alpha' }
/** Les lycées sans valeur vont toujours à la fin. Au tri par taux, les hors rang suivent les classés. */
export function trier(lignes: Ligne[], tri: Tri): Ligne[] {
  const v = (l: Ligne) => (tri === 'taux' ? (l.etat === 3 ? l.taux : null) : tri === 'admis' ? l.resultat?.admis : tri === 'progression' ? l.points : null) ?? null
  const reste = (l: Ligne) => (l.etat === 1 ? 1 : 0)
  return [...lignes].sort((a, b) => {
    const x = v(a), y = v(b)
    if (x !== null && y !== null) return y - x || alpha(a, b)
    if (x !== null) return -1
    if (y !== null) return 1
    return (tri === 'alpha' ? 0 : reste(a) - reste(b)) || alpha(a, b)
  })
}

export const pct = (t: number) => `${t.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`
export function points(p: number) {
  const n = Math.abs(p).toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  return `${p > 0 ? '+' : p < 0 ? '−' : ''}${n} ${Math.abs(p) < 2 ? 'point' : 'points'}`
}
