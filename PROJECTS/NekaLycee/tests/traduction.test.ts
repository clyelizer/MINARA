import { describe, expect, it } from 'vitest'
import { versJournal, versRessource, type LigneRessource } from '../src/features/equipe/traduction'

const ligne: LigneRessource = { id: 'r', kind: 'course', title: 'T', class_code: '10E-COM', subject_key: '10E-COM-mathematiques', chapter_key: null, rights: 'link_only', rights_evidence: null, status: 'review_rights', created_by: 'a', published_by: null, withdrawn_reason: null,
  created_at: '2026-12-29T10:00:00Z', submitted_at: '2026-12-29T12:00:00Z', external_url: 'https://example.com', sources: { title: 'S', organisation: null, source_class: 'community' },
  reviews: [{ kind: 'pedagogy', decision: 'approved', comment: null, reviewer_id: 'b', created_at: '2026-12-29T13:00:00Z' }, { kind: 'rights', decision: 'approved', comment: null, reviewer_id: 'c', created_at: '2026-12-29T11:00:00Z' }] }

describe('de la base vers l’espace de l’équipe', () => {
  it('une relecture d’avant le dernier envoi ne compte plus', () => {
    expect(versRessource(ligne).relectures).toEqual([{ genre: 'contenu', avis: 'approuve', par: 'b', le: Date.parse('2026-12-29T13:00:00Z') }])
    expect(versRessource({ ...ligne, submitted_at: null }).relectures).toEqual([])
  })
  it('un état inconnu n’est jamais montré comme publié', () => expect(versRessource({ ...ligne, status: 'nouveau' }).etat).toBe('withdrawn'))
  it('le journal nomme la personne, la permission et le retrait', () => {
    const [x, y] = versJournal([{ id: 1, at: ligne.created_at, actor: 'a', action: 'INSERT', entity: 'user_permissions', old_row: null, new_row: { user_id: 'b', permission_code: 'course.create' } }, { id: 2, at: ligne.created_at, actor: 'a', action: 'DELETE', entity: 'user_roles', old_row: { user_id: 'z', role_code: 'contributor' }, new_row: null }],
      [{ id: 'b', nom: 'Awa', role: 'contributor', permissions: [] }])
    expect([x.action, x.objet]).toEqual(['Permission donnée', 'Awa : Créer des cours']); expect([y.action, y.objet]).toEqual(['Rôle retiré', 'Compte supprimé : Contributeur'])
  })
})
