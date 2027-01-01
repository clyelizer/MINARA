import { lesQuiz, matiere, normaliser, pluriel, ressourcesDeClasse, TYPES, type Ressource } from '@/data'
import { GENRES } from '@/data/documents'
import type { NomIcone } from '@/ui'
import { estBac, pasRecopie, sujetsDe } from '../examens/sujets'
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

/** Une carte de la bibliothèque : un cours, un quiz, un sujet, une vidéo ou un site. */
export interface Element { id: string; titre: string; matiere?: string; detail: string; icone: NomIcone; vers?: string; url?: string; ids: string[] }
export const RAYONS = {
  cours: { titre: 'Cours', sous: 'Leçons recopiées de vrais documents', quoi: 'Cours' },
  exercices: { titre: 'Exercices', sous: 'Séries et feuilles de travaux dirigés', quoi: 'Exercices' },
  bac: { titre: 'Sujets du bac', sous: 'Les vrais énoncés', quoi: 'Sujets' },
  quiz: { titre: 'Quiz', sous: 'Pour te tester', quoi: 'Quiz' },
  sujets: { titre: 'Devoirs et compositions', sous: 'Donnés dans des lycées', quoi: 'Sujets' },
  videos: { titre: 'Vidéos', sous: 'Sur YouTube, avec une connexion', quoi: 'Vidéos' },
  sites: { titre: 'Sur d’autres sites', sous: 'Documents et sites externes, non relus', quoi: 'Liens' },
} as const
export type Rayon = keyof typeof RAYONS
const nomMatiere = (id?: string) => matiere(id)?.nom

/** Classe tout ce qui existe pour une classe, d'abord par type, puis par matière. */
export function rayons(classeId: string): Record<Rayon, Element[]> {
  const r: Record<Rayon, Element[]> = { cours: [], exercices: [], bac: [], quiz: [], sujets: [], videos: [], sites: [] }
  const dans = (l: string[]) => l.find((m) => m.startsWith(`${classeId}-`))
  for (const x of ressourcesDeClasse(classeId)) {
    if (x.interne) { if (x.type === 'course' || x.type === 'exercise') r[x.type === 'course' ? 'cours' : 'exercices'].push({ id: x.id, titre: x.titre, matiere: dans(x.matieres), detail: TYPES[x.type], icone: x.type === 'course' ? 'book-open' : 'pencil-simple', vers: `/bibliotheque/lire/${x.id}`, ids: [x.id] }) }
    else if (x.url && pasRecopie(x)) r[x.type === 'video' ? 'videos' : 'sites'].push({ id: x.id, titre: x.titre, matiere: dans(x.matieres), detail: x.type === 'video' ? [x.auteur, x.duree].filter(Boolean).join(', ') : `${TYPES[x.type]}, ${x.auteur}`, icone: x.type === 'video' ? 'play' : 'arrow-square-out', url: x.url, ids: [x.id] })
  }
  for (const s of sujetsDe(classeId)) r[estBac(s) ? 'bac' : 'sujets'].push({ id: s.id, titre: s.titre, matiere: dans(s.matieres), detail: `${GENRES[s.genre]}, ${pluriel(s.exercices.length, 'exercice')}`, icone: 'exam', vers: `/examens/${s.id}`, ids: [s.id] })
  for (const q of lesQuiz()) if (dans(q.matieres)) r.quiz.push({ id: q.id, titre: q.titre, matiere: dans(q.matieres), detail: pluriel(q.questions, 'question'), icone: 'clipboard-text', vers: `/cours/quiz/${q.id}`, ids: [q.id] })
  r.bac.sort((a, b) => Number(b.titre.match(/\d{4}/)?.[0] ?? 0) - Number(a.titre.match(/\d{4}/)?.[0] ?? 0))
  return r
}
export function trier(l: Element[], f: Filtres, telecharges: Set<string>) {
  const mots = normaliser(f.q).split(' ').filter(Boolean)
  return l.filter((x) => (!f.matiere || x.matiere === f.matiere) && (!f.hors || x.ids.some((i) => telecharges.has(i))) && (!mots.length || ((t) => mots.every((m) => t.includes(m)))(normaliser(`${x.titre} ${x.detail} ${nomMatiere(x.matiere) ?? ''}`))))
}
