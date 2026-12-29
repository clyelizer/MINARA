import { chapitre, matiere, matieresDe, normaliser, pluriel, QUIZ, ressourcesDeClasse, TYPES, type Ressource } from '@/data'
import type { NomIcone } from '@/ui'
import { estBac, etapes, pasRecopie, sujetsDe } from '../examens/sujets.demo'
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
  cours: { titre: 'Cours', sous: 'Leçons et exercices corrigés', quoi: 'Cours' },
  bac: { titre: 'Sujets du bac', sous: 'Les vrais énoncés, avec un corrigé', quoi: 'Sujets' },
  quiz: { titre: 'Quiz', sous: 'Dix questions pour te tester', quoi: 'Quiz' },
  sujets: { titre: 'Devoirs et sujets d’entraînement', sous: 'Écrits pour NekaLycee, avec corrigé', quoi: 'Sujets' },
  videos: { titre: 'Vidéos', sous: 'Sur YouTube, avec une connexion', quoi: 'Vidéos' },
  sites: { titre: 'Sur d’autres sites', sous: 'Documents et sites externes, non relus', quoi: 'Liens' },
} as const
export type Rayon = keyof typeof RAYONS
const nomMatiere = (id?: string) => matiere(id)?.nom

/** Classe tout ce qui existe pour une classe, d'abord par type, puis par matière. */
export function rayons(classeId: string): Record<Rayon, Element[]> {
  const r: Record<Rayon, Element[]> = { cours: [], bac: [], quiz: [], sujets: [], videos: [], sites: [] }
  const groupes = new Map<string, Ressource[]>()
  for (const x of ressourcesDeClasse(classeId)) {
    if (x.interne && !x.groupe) continue // fiches d'essai, remplacées par les cours complets
    if (x.interne) { const k = x.groupe ? `${x.matieres[0]}|${x.groupe}` : x.id; groupes.set(k, [...(groupes.get(k) ?? []), x]) }
    else if (x.url && pasRecopie(x)) r[x.type === 'video' ? 'videos' : 'sites'].push({ id: x.id, titre: x.titre, matiere: x.matieres.find((m) => m.startsWith(classeId)), detail: x.type === 'video' ? [x.auteur, x.duree].filter(Boolean).join(', ') : `${TYPES[x.type]}, ${x.auteur}`, icone: x.type === 'video' ? 'play' : 'arrow-square-out', url: x.url, ids: [x.id] })
  }
  for (const [k, l] of groupes) {
    const a = l[0], ch = a.chapitres.length === 1 ? chapitre(a.chapitres[0]) : undefined, n = l.filter((x) => !/^Exercices/.test(x.titre)).length
    r.cours.push({ id: k, titre: a.groupe ?? a.titre, matiere: a.matieres.find((m) => m.startsWith(classeId)), detail: a.groupe ? `${pluriel(n, 'leçon')}${n < l.length ? ' et une feuille d’exercices' : ''}` : 'Une fiche', icone: 'book-open', vers: ch && a.groupe ? `/cours/chapitre/${ch.chapitre.id}` : `/bibliotheque/lire/${a.interne}`, ids: l.map((x) => x.id) })
  }
  for (const s of sujetsDe(classeId)) r[estBac(s) ? 'bac' : 'sujets'].push({ id: s.id, titre: s.titre, matiere: matieresDe(classeId).find((m) => m.nom === s.matiere)?.id, detail: `${s.type}, ${pluriel(etapes(s).length, 'question')}`, icone: 'exam', vers: `/examens/${s.id}`, ids: [] })
  for (const q of QUIZ) if (q.matiere.startsWith(`${classeId}-`)) r.quiz.push({ id: q.id, titre: q.titre.replace(/^Quiz : (.)/, (_, c: string) => c.toUpperCase()), matiere: q.matiere, detail: pluriel(q.questions, 'question'), icone: 'clipboard-text', vers: `/cours/quiz/${q.id}`, ids: [] })
  r.bac.reverse(); r.bac.sort((a, b) => Number(b.titre.match(/\d{4}/)?.[0] ?? 0) - Number(a.titre.match(/\d{4}/)?.[0] ?? 0))
  return r
}
export function trier(l: Element[], f: Filtres, telecharges: Set<string>) {
  const mots = normaliser(f.q).split(' ').filter(Boolean)
  return l.filter((x) => (!f.matiere || x.matiere === f.matiere) && (!f.hors || x.ids.some((i) => telecharges.has(i))) && (!mots.length || ((t) => mots.every((m) => t.includes(m)))(normaliser(`${x.titre} ${x.detail} ${nomMatiere(x.matiere) ?? ''}`))))
}
