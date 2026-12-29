import { useEffect, useState } from 'react'
import { SOURCES, type SourceClasse } from '@/data'
import { db } from '@/store/db'
import { ADRESSE, CLE_PUBLIQUE, SERVEUR } from '@/store/serveur'

interface Ligne { id: string; kind: string; title: string; author: string | null; external_url: string; subject_key: string; sources: { source_class: SourceClasse } | null }
export interface Ajout { id: string; titre: string; matiere: string; url: string; detail: string; genre: string }
/** Contenus publiés par l'équipe pour cette classe. Hors connexion, la dernière liste reçue reste affichée. */
export function useAjouts(classe: string): Ajout[] {
  const [l, set] = useState<Ajout[]>([])
  useEffect(() => {
    if (!SERVEUR) return
    let vivant = true
    const cle = `ajouts:${classe}`, poser = (x: Ajout[]) => { if (vivant) set(x) }
    void (async () => {
      const b = await db(); poser(((await b.get('divers', cle)) as Ajout[] | undefined) ?? [])
      if (!navigator.onLine) return
      const q = new URLSearchParams({ select: 'id,kind,title,author,external_url,subject_key,sources(source_class)', status: 'eq.published', class_code: `eq.${classe}`, order: 'published_at.desc', limit: '200' })
      const r = await fetch(`${ADRESSE}/rest/v1/resources?${q}`, { headers: { apikey: CLE_PUBLIQUE } })
      if (!r.ok) return
      const n = ((await r.json()) as Ligne[]).filter((x) => /^https?:\/\//.test(x.external_url)).map((x) => ({ id: x.id, titre: x.title, matiere: x.subject_key, url: x.external_url, genre: x.kind, detail: [x.author, x.sources && SOURCES[x.sources.source_class].toLowerCase()].filter(Boolean).join(', ') }))
      await b.put('divers', n, cle); poser(n)
    })().catch(() => { /* serveur injoignable : la liste gardée suffit */ })
    return () => { vivant = false }
  }, [classe])
  return l
}
