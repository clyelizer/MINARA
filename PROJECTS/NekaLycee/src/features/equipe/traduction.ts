// De la base vers les types de regles.ts. Aucun appel réseau ici.
import type { SourceClasse, TypeRessource } from '@/data'
import { ETATS, PERMISSIONS, ROLES, type Droits, type Entree, type EtatRessource, type Permission, type Personne, type RessourceEquipe, type Role } from './regles'

export interface LigneRessource {
  id: string; kind: string; title: string; class_code: string; subject_key: string; chapter_key: string | null; rights: Droits; rights_evidence: string | null; status: string
  created_by: string | null; published_by: string | null; withdrawn_reason: string | null; created_at: string; submitted_at: string | null; external_url: string | null
  sources: { title: string; organisation: string | null; source_class: SourceClasse } | null
  reviews: { kind: string; decision: string; comment: string | null; reviewer_id: string; created_at: string }[]
}
export interface LigneJournal { id: number; at: string; actor: string | null; action: string; entity: string; old_row: Record<string, unknown> | null; new_row: Record<string, unknown> | null }
const etatDe = (s: unknown): EtatRessource => (String(s) in ETATS ? (s as EtatRessource) : 'withdrawn')

export const versRessource = (l: LigneRessource): RessourceEquipe => ({
  id: l.id, auteur: l.created_by ?? '', etat: etatDe(l.status), cree: Date.parse(l.created_at), titre: l.title, type: l.kind as TypeRessource, classe: l.class_code, matiere: l.subject_key,
  ...(l.chapter_key ? { chapitre: l.chapter_key } : {}), sourceTitre: l.sources?.title ?? '', organisme: l.sources?.organisation ?? '', sourceClasse: l.sources?.source_class ?? 'community',
  url: l.external_url ?? '', diffusion: 'lien', droits: l.rights, preuve: l.rights_evidence ?? '', ...(l.published_by ? { publiePar: l.published_by } : {}), ...(l.withdrawn_reason ? { retrait: l.withdrawn_reason } : {}),
  // Une version renvoyée repart avec deux relectures neuves : celles d'avant l'envoi ne comptent plus.
  relectures: l.reviews.filter((r) => l.submitted_at && Date.parse(r.created_at) >= Date.parse(l.submitted_at)).sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((r) => ({ genre: r.kind === 'rights' ? 'droits' as const : 'contenu' as const, avis: r.decision === 'approved' ? 'approuve' as const : 'refuse' as const, par: r.reviewer_id, le: Date.parse(r.created_at), ...(r.comment ? { motif: r.comment } : {}) })),
})

const PASSAGES: Partial<Record<EtatRessource, string>> = { submitted: 'Envoyée en relecture', review_pedagogy: 'Relecture commencée', review_rights: 'Contenu approuvé', approved: 'Droits approuvés', published: 'Publiée', rejected: 'Correction demandée', withdrawn: 'Retirée' }
export function versJournal(l: LigneJournal[], gens: Personne[]): Entree[] {
  const nom = (id: unknown) => gens.find((p) => p.id === id)?.nom ?? 'Compte supprimé'
  return l.map((x): Entree => {
    const n = x.new_row ?? {}, o = x.old_row ?? {}, base = { n: x.id, le: Date.parse(x.at), qui: x.actor ?? '' }
    if (x.entity === 'resources') {
      const objet = String(n.title ?? o.title ?? '')
      if (x.action === 'INSERT') return { ...base, action: 'Brouillon créé', objet, apres: ETATS.draft }
      if (x.action === 'DELETE') return { ...base, action: 'Ressource supprimée', objet }
      const a = etatDe(n.status), av = etatDe(o.status)
      return a === av ? { ...base, action: 'Brouillon modifié', objet } : { ...base, action: PASSAGES[a] ?? 'Étape changée', objet, avant: ETATS[av], apres: ETATS[a] }
    }
    const role = x.entity === 'user_roles', code = String((role ? n.role_code ?? o.role_code : n.permission_code ?? o.permission_code) ?? '')
    const quoi = role ? ROLES[code as Role] ?? code : PERMISSIONS[code as Permission] ?? code
    const retire = x.action === 'DELETE' || !!n.revoked_at
    if (role && code === 'student' && x.action === 'INSERT') return { ...base, action: 'Compte créé', objet: nom(n.user_id) }
    return { ...base, action: `${role ? 'Rôle' : 'Permission'} ${role ? (retire ? 'retiré' : 'donné') : retire ? 'retirée' : 'donnée'}`, objet: `${nom(n.user_id ?? o.user_id)} : ${quoi}` }
  })
}
