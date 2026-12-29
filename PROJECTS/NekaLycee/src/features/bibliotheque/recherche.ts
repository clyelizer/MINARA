import { matiere, normaliser, ressourcesDeClasse, TYPES, type Ressource } from '@/data'
export interface Filtres { q: string; matiere: string; type: string; source: string; corrige: boolean; hors: boolean }
export const depuisUrl = (p: URLSearchParams): Filtres => ({ q: p.get('q') ?? '', matiere: p.get('matiere') ?? '', type: p.get('type') ?? '', source: p.get('source') ?? '', corrige: p.get('corrige') === '1', hors: p.get('hors') === '1' })
export function versUrl(p: URLSearchParams, f: Filtres) {
  const q = new URLSearchParams(p)
  for (const [k, v] of Object.entries(f)) { if (v) q.set(k, v === true ? '1' : v); else q.delete(k) }
  return q
}
const texteDe = (r: Ressource) => normaliser([r.titre, r.auteur, r.annees, TYPES[r.type], ...r.matieres.map((m) => matiere(m)?.nom)].join(' '))
export function chercher(classe: string, f: Filtres, telecharges: Set<string>): Ressource[] {
  const mots = normaliser(f.q).split(' ').filter(Boolean)
  return ressourcesDeClasse(classe).filter((r) =>
    (!f.matiere || r.matieres.includes(f.matiere)) && (!f.type || r.type === f.type) && (!f.source || r.source === f.source)
    && (!f.corrige || r.corrige !== 'non') && (!f.hors || telecharges.has(r.id))
    && (!mots.length || mots.every((m) => texteDe(r).includes(m))))
}
