import type { Lycee, Mentions, Resultat, SerieBrute, SourceType, Statut } from './calcul'

// JEU ENTIÈREMENT FICTIF. Aucun nom, lieu ni chiffre ne correspond à un établissement réel.
export type Vue = 'classement' | 'effectifs' | 'annuaire'
export const SESSIONS = [2026, 2025, 2024]
export const NOM_LONG = 'Lycée d’enseignement général et technologique Exemple-du-Très-Long-Nom de la Commune rurale de Démonstration-sur-Fleuve'

const NOMS = ['du Fleuve', 'de la Vallée', 'des Collines', 'de l’Horizon', 'du Baobab', 'des Manguiers', 'du Karité', 'de la Savane', 'du Plateau', 'de l’Oasis', 'des Dunes', 'du Marché', 'de la Digue', 'du Pont', 'des Rôniers', 'de la Rive', 'du Tamarinier', 'de l’Aube', 'des Tisserands', 'du Balafon', 'de la Kora', 'des Cauris', 'du Mil', 'du Sorgho', 'de l’Indigo', 'du Bogolan', 'des Potiers', 'de la Falaise', 'du Delta', 'des Pirogues', 'du Grenier', 'de la Place', 'du Néré', 'des Acacias', 'de la Source', 'du Rônier', 'des Nénuphars', 'du Hibou', 'de la Lune', 'du Calao', 'des Hérons', 'de la Clairière', 'du Moulin', 'des Lucioles']
const ACADEMIES = ['Académie exemple A', 'Académie exemple B', 'Académie exemple C', 'Académie exemple D']
const STATUTS: Statut[] = ['public', 'prive', 'public', 'communautaire', 'public', 'confessionnel', 'technique']
const slug = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

export const LYCEES: Lycee[] = [{ slug: 'lycee-exemple-tres-long-nom', nom: NOM_LONG, sigle: 'LEGTE-DLN', commune: 'Commune rurale fictive au nom composé particulièrement long', region: 'Région exemple 1', academie: ACADEMIES[0], statut: 'communautaire' as Statut | null },
  ...NOMS.map((n, i): Lycee => {
    const a = i < 18 ? 0 : 1 + (i % 3)
    return { slug: slug(`lycee-exemple-${n}`), nom: `Lycée Exemple ${n}`, commune: `Ville fictive ${a * 3 + (i % 3) + 1}`, region: `Région exemple ${a < 2 ? 1 : a}`, academie: ACADEMIES[a], statut: i % 13 === 11 ? null : STATUTS[i % STATUTS.length] }
  })]

// Générateur à graine fixe : le même jeu à chaque ouverture.
let graine = 20261229
const alea = () => ((graine = (Math.imul(graine, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff)
const entre = (a: number, b: number) => Math.round(a + alea() * (b - a))
function mentionsDe(admis: number): Mentions {
  const tresBien = Math.floor(admis * 0.03), bien = Math.floor(admis * 0.1), assezBien = Math.floor(admis * 0.27), excellent = admis > 150 ? 1 : 0
  return { excellent, tresBien, bien, assezBien, passable: admis - excellent - tresBien - bien - assezBien }
}
const JOUR: Record<number, string> = { 2026: '2026-12-12', 2025: '2025-11-20', 2024: '2024-11-22' }

function resultats(): Resultat[] {
  const out: Resultat[] = []
  LYCEES.forEach((l, i) => {
    const niveau = 26 + alea() * 48
    const tailles: [string, number][] = [['TSExp', entre(34, 120)], ['TSE', entre(i % 2 ? 31 : 12, 52)], ['TSEco', entre(12, 60)]]
    if (i % 3 !== 0) tailles.push(['TSS', entre(20, 70)])
    if (i % 4 !== 1) tailles.push(['TLL', entre(10, 55)])
    if (i % 5 === 2) tailles.push(['TAL', 3])
    for (const session of [2024, 2025, 2026]) {
      if (i % 11 === 7) continue // aucun résultat connu : fiche d'annuaire
      const derive = (session - 2025) * (alea() * 7 - 1.5)
      const petit = i % 15 === 6
      const series = (petit ? ([['TSExp', 14], ['TSEco', 10]] as [string, number][]) : tailles).map(([code, n]): SerieBrute => {
        const candidats = petit || n < 5 ? n : Math.max(8, n + entre(-3, 3))
        const t = Math.min(92, Math.max(8, niveau + derive + alea() * 14 - 7))
        return { code, candidats, admis: Math.min(candidats, Math.round((candidats * t) / 100)) }
      })
      const candidats = series.reduce((s, x) => s + x.candidats!, 0), admis = series.reduce((s, x) => s + x.admis, 0)
      const source: SourceType = i % 11 === 4 ? 'press_reported' : i % 11 === 9 ? 'school_submitted' : i === 32 ? 'unverified' : 'official_cnece'
      const officiel = source === 'official_cnece'
      const r: Resultat = { lycee: l.slug, session, source, methode: officiel && i % 5 === 3 ? 'computed_from_official_list' : 'published', confirme: officiel ? JOUR[session] : null, inscrits: candidats + entre(0, 9), candidats, admis, tauxPublie: null, rangOfficiel: null, mentions: officiel ? mentionsDe(admis) : null, series }
      if (officiel && i % 14 === 10) { r.candidats = null; r.inscrits = null; r.methode = 'computed_from_official_list'; r.series = series.map((s) => ({ ...s, candidats: null })) } // effectifs seuls
      if (i === 24 && session === 2026) r.suspendu = true
      out.push(r)
    }
  })
  // Deux lycées à égalité parfaite, pour montrer les rangs ex aequo.
  for (const session of SESSIONS) {
    const a = out.find((r) => r.lycee === LYCEES[1].slug && r.session === session)!, b = out.find((r) => r.lycee === LYCEES[3].slug && r.session === session)!
    Object.assign(b, { ...structuredClone(a), lycee: b.lycee })
  }
  return out
}
const RESULTATS = resultats()

/** Les trois situations possibles au lancement : seule la première suppose des chiffres officiels complets. */
export function resultatsPour(vue: Vue): Resultat[] {
  if (vue === 'annuaire') return []
  if (vue === 'classement') return RESULTATS
  return RESULTATS.filter((r) => r.source === 'official_cnece').map((r) => ({ ...r, methode: 'computed_from_official_list', inscrits: null, candidats: null, tauxPublie: null, rangOfficiel: null, suspendu: false, series: r.series.map((s) => ({ ...s, candidats: null })) }))
}
