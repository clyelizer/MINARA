import { useSyncExternalStore } from 'react'
import { classe as trouver, type Classe } from '@/data'

export type Theme = 'clair' | 'sombre' | 'systeme'
export interface Profil { classe: string | null; theme: Theme }
const CLE = 'nekalycee.profil'
const DEFAUT: Profil = { classe: null, theme: 'clair' }

function lire(): Profil {
  try {
    const p = { ...DEFAUT, ...JSON.parse(localStorage.getItem(CLE) ?? '{}') } as Profil
    return trouver(p.classe) ? p : { ...p, classe: null }
  } catch { return DEFAUT }
}
let courant = lire()
const abonnes = new Set<() => void>()
const prevenir = () => abonnes.forEach((f) => f())

export function modifierProfil(p: Partial<Profil>) {
  courant = { ...courant, ...p }
  try { localStorage.setItem(CLE, JSON.stringify(courant)) } catch { /* stockage refusé : le choix vaut pour cette visite */ }
  appliquerTheme()
  prevenir()
}
export function appliquerTheme() {
  const sombre = courant.theme === 'sombre' || (courant.theme === 'systeme' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.dataset.apparence = sombre ? 'sombre' : 'clair'
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', sombre ? '#16201C' : '#F5F7FC')
}
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => { if (e.key === CLE) { courant = lire(); appliquerTheme(); prevenir() } })
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener('change', () => appliquerTheme())
}
const abonner = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f) } }
export const useProfil = () => useSyncExternalStore(abonner, () => courant)
export const useClasse = (): Classe | undefined => trouver(useProfil().classe)
