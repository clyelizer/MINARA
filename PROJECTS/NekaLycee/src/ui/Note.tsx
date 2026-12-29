import { useEffect, useRef, useState } from 'react'
import { db, nouvelId, type Note } from '@/store/db'
import { enregistrerNote } from '@/store/eleve'
import { useProfil } from '@/store/profil'
/** Une note par chapitre ou par ressource, enregistrée pendant la frappe et à la fermeture. */
export function ChampNote({ lien, aide }: { lien: { chapitre?: string; ressource?: string }; aide?: string }) {
  const classe = useProfil().classe ?? ''
  const cle = lien.chapitre ?? lien.ressource!
  const [texte, setTexte] = useState<string | null>(null)
  const [etat, setEtat] = useState<'' | 'attente' | 'ok' | 'echec'>('')
  const note = useRef<Omit<Note, 'modifie'> | null>(null)
  const sale = useRef(false)
  const minuterie = useRef<ReturnType<typeof setTimeout>>(undefined)
  const ecrire = useRef(async () => {})
  ecrire.current = async () => {
    clearTimeout(minuterie.current)
    if (!sale.current || !note.current) return
    sale.current = false
    try { await enregistrerNote(note.current); setEtat('ok') } catch { sale.current = true; setEtat('echec') }
  }
  useEffect(() => {
    let vivant = true
    void (async () => {
      const n = (await (await db()).getAll('notes')).find((x) => (lien.chapitre ? x.chapitre === lien.chapitre : x.ressource === lien.ressource))
      if (!vivant) return
      note.current = n ?? { id: nouvelId(), classe, texte: '', ...lien }
      setTexte(n?.texte ?? '')
    })().catch(() => vivant && setEtat('echec'))
    const f = () => { if (document.visibilityState === 'hidden') void ecrire.current() }
    document.addEventListener('visibilitychange', f)
    return () => { vivant = false; document.removeEventListener('visibilitychange', f); void ecrire.current() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle])
  return (
    <label className="champ"><span>Mes notes</span>{aide && <small>{aide}</small>}
      <textarea className="saisie" disabled={texte === null} maxLength={20000} value={texte ?? ''} onBlur={() => void ecrire.current()} onChange={(e) => {
        setTexte(e.target.value); note.current = { ...note.current!, texte: e.target.value }; sale.current = true; setEtat('attente')
        clearTimeout(minuterie.current); minuterie.current = setTimeout(() => void ecrire.current(), 800)
      }} />
      <small role="status">{etat === 'attente' ? 'Enregistrement…' : etat === 'ok' ? 'Enregistré sur ce téléphone.' : etat === 'echec' ? 'La note n’a pas pu être enregistrée. Vérifie l’espace libre.' : ' '}</small>
    </label>
  )
}
