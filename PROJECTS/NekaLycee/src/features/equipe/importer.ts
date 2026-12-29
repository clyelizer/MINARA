// Lecture d'une liste d'admis déjà débarrassée des identités. Rien n'est envoyé ni conservé avant validation, sauf les effectifs.
import { CLASSES, normaliser } from '@/data'
import type { LigneLycee } from './regles'

export const COLONNES = ['code_etablissement', 'serie', 'mention', 'statut'] as const
const PERSONNEL = /\b(noms?|prenoms?|naissance|nee?|date|age|sexe|genre|telephone|tel|contact|email|mail|adresse|matricule|candidat|photo)\b/
const MENTIONS: Record<string, string> = { p: 'Passable', passable: 'Passable', ab: 'Assez bien', 'assez bien': 'Assez bien', b: 'Bien', bien: 'Bien', tb: 'Très bien', 'tres bien': 'Très bien', e: 'Excellent', excellent: 'Excellent' }
export const ORDRE_MENTIONS = ['Passable', 'Assez bien', 'Bien', 'Très bien', 'Excellent']
const SERIES = new Map(CLASSES.filter((c) => c.niveau === 'TERM').map((c) => [normaliser(c.code), c.code]))
/** Sous cet effectif, les mentions d'un lycée ne sont pas gardées : elles désigneraient des personnes. */
export const SEUIL_MENTIONS = 5

export type Lecture =
  | { ok: false; personnel: boolean; erreurs: string[] }
  | { ok: true; total: number; libres: number; lycees: LigneLycee[] }

/** CSV avec guillemets ; séparateur détecté sur l'en-tête. */
export function lireCsv(texte: string): string[][] {
  const t = texte.replace(/^\uFEFF/, '')
  const tete = t.split(/\r?\n/, 1)[0]
  const sep = [';', '\t', ','].reduce((a, b) => (tete.split(b).length > tete.split(a).length ? b : a))
  const lignes: string[][] = [[]]
  let champ = '', cite = false
  const fin = () => { lignes[lignes.length - 1].push(champ.trim()); champ = '' }
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (cite) { if (c === '"' && t[i + 1] === '"') { champ += '"'; i++ } else if (c === '"') cite = false; else champ += c }
    else if (c === '"' && !champ.trim()) { champ = ''; cite = true }
    else if (c === sep) fin()
    else if (c === '\n') { fin(); lignes.push([]) }
    else if (c !== '\r') champ += c
  }
  fin()
  return lignes.filter((l) => l.some(Boolean))
}

export function analyser(texte: string): Lecture {
  const [tete, ...corps] = lireCsv(texte)
  const non = (erreurs: string[], personnel = false): Lecture => ({ ok: false, personnel, erreurs })
  if (!tete) return non(['Le fichier est vide.'])
  const cols = tete.map((c) => normaliser(c).replace(/ /g, '_'))
  const perso = tete.filter((_, i) => !(COLONNES as readonly string[]).includes(cols[i]) && PERSONNEL.test(cols[i].replace(/_/g, ' ')))
  if (perso.length) return non([`Colonne interdite : ${perso.join(', ')}. Supprimez les données personnelles du fichier avant de l’importer.`], true)
  const enTrop = tete.filter((_, i) => !(COLONNES as readonly string[]).includes(cols[i]))
  // Liste fermée : une colonne inconnue peut contenir une identité, elle bloque donc aussi.
  if (enTrop.length) return non([`Colonne non prévue : ${enTrop.map((c) => c || 'sans titre').join(', ')}. Gardez seulement ${COLONNES.join(', ')}.`], true)
  const manque = COLONNES.filter((c) => !cols.includes(c))
  if (manque.length) return non([`Colonne manquante : ${manque.join(', ')}.`])
  if (new Set(cols).size !== cols.length) return non(['Une colonne apparaît deux fois.'])
  if (!corps.length) return non(['Le fichier ne contient aucune ligne de résultat.'])

  const erreurs: string[] = []
  const lycees = new Map<string, LigneLycee>()
  let libres = 0
  corps.forEach((l, i) => {
    const n = i + 2
    if (l.length !== cols.length) { erreurs.push(`Ligne ${n} : ${l.length} colonnes au lieu de ${cols.length}.`); return }
    const v = Object.fromEntries(cols.map((c, j) => [c, l[j]])) as Record<(typeof COLONNES)[number], string>
    const statut = v.statut.toUpperCase()
    if (statut !== 'R' && statut !== 'CL') { erreurs.push(`Ligne ${n} : statut inconnu. Valeurs acceptées : R ou CL.`); return }
    const serie = SERIES.get(normaliser(v.serie)), mention = MENTIONS[normaliser(v.mention)]
    if (!serie) { erreurs.push(`Ligne ${n} : série inconnue.`); return }
    if (!mention) { erreurs.push(`Ligne ${n} : mention inconnue.`); return }
    if (statut === 'CL') { libres++; return }
    const code = v.code_etablissement.toUpperCase()
    if (!/^[A-Z0-9][A-Z0-9_/-]{0,19}$/.test(code)) { erreurs.push(`Ligne ${n} : code d’établissement non valable.`); return }
    const x = lycees.get(code) ?? { code, admis: 0, series: {}, mentions: {} }
    x.admis++; x.series[serie] = (x.series[serie] ?? 0) + 1; x.mentions![mention] = (x.mentions![mention] ?? 0) + 1
    lycees.set(code, x)
  })
  // Le contenu des cellules n'est jamais recopié dans un message : il peut s'agir d'un nom.
  if (erreurs.length) return non(erreurs.length > 5 ? [...erreurs.slice(0, 5), `Et ${erreurs.length - 5} autres lignes à corriger.`] : erreurs)
  return { ok: true, total: corps.length, libres, lycees: [...lycees.values()].map((x) => (x.admis < SEUIL_MENTIONS ? { ...x, mentions: null } : x)).sort((a, b) => a.code.localeCompare(b.code)) }
}

/** Fichier UTF-8, sinon Windows-1252 (exports de tableur). */
export async function lireFichier(f: Blob): Promise<string> {
  const o = await f.arrayBuffer()
  try { return new TextDecoder('utf-8', { fatal: true }).decode(o) } catch { return new TextDecoder('windows-1252').decode(o) }
}
/** Échantillon de 5 %, régulier et reproductible, à comparer à la main au document. */
export function echantillon<T>(l: T[]): T[] {
  const n = Math.max(1, Math.ceil(l.length * 0.05)), pas = l.length / n
  return l.length ? Array.from({ length: n }, (_, i) => l[Math.floor(i * pas + pas / 2)]) : []
}
