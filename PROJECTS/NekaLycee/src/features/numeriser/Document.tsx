import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { matieresDe, pluriel } from '@/data'
import type { PageScannee } from '@/store/db'
import { octets } from '@/store/telechargements'
import { Avis, Chargement, EnTete, Icone, Vide } from '@/ui'
import { BoutonsAjout, useAjout, useUrl } from './commun'
import { classer, deplacer, enPdf, renommer, supprimer, supprimerPage, useDocument } from './depot'
import { nomFichier } from './pdf'

const RETOUR = { vers: '/numeriser', texte: 'Numériser' }
const partage = () => { try { return !!navigator.canShare?.({ files: [new File(['%PDF-'], 'a.pdf', { type: 'application/pdf' })] }) } catch { return false } }
export function Document() {
  const { id = '' } = useParams(); const aller = useNavigate(); const { donnees, erreur } = useDocument(id)
  const a = useAjout(async () => id, (_, pages) => { if (pages.length === 1) aller(`/numeriser/${id}/${pages[0]}`) })
  const [titre, setTitre] = useState<string>(); const [demande, setDemande] = useState(false); const [message, setMessage] = useState<{ ok: boolean; texte: string }>()
  const [peutPartager] = useState(partage)
  if (erreur) return <><EnTete titre="Document" retour={RETOUR} /><Avis ton="erreur" icone="warning-circle">Le stockage de ce navigateur est inaccessible.</Avis></>
  if (donnees === undefined) return <><EnTete titre="Document" retour={RETOUR} /><Chargement /></>
  if (!donnees) return <><EnTete titre="Document supprimé" retour={RETOUR} /><Vide action={<Link className="btn" to="/numeriser">Voir mes documents</Link>}>Ce document n’est plus sur ce téléphone.</Vide></>
  const { doc, pages } = donnees; const poids = pages.reduce((s, p) => s + p.rendu.size, 0)
  const sortir = async (par: 'fichier' | 'partage') => {
    setMessage(undefined)
    try {
      const f = new File([await enPdf(doc.titre, pages)], nomFichier(doc.titre), { type: 'application/pdf' })
      if (par === 'partage') { await navigator.share({ files: [f], title: doc.titre }); return }
      const l = document.createElement('a'); const u = URL.createObjectURL(f); l.href = u; l.download = f.name; l.click(); setTimeout(() => URL.revokeObjectURL(u), 60000)
      setMessage({ ok: true, texte: `${f.name}, ${octets(f.size)}. Il se trouve dans les téléchargements de ton téléphone.` })
    } catch (e) { if ((e as Error).name !== 'AbortError') setMessage({ ok: false, texte: 'Le PDF n’a pas pu être créé. Réessaie.' }) }
  }
  return <><EnTete titre={doc.titre} sous={`${pluriel(pages.length, 'page')}, ${octets(poids)}`} retour={RETOUR} /><div className="pile-l">
    {pages.length > 0 && <div className="pile"><div className="rangee"><button className="btn principal" onClick={() => void sortir('fichier')}><Icone nom="file-pdf" />Enregistrer le PDF</button>{peutPartager && <button className="btn" onClick={() => void sortir('partage')}><Icone nom="share-network" />Partager</button>}</div>
      <div role="status">{message?.ok && <Avis icone="check-circle">{message.texte}</Avis>}</div>{message && !message.ok && <Avis ton="erreur" icone="warning-circle">{message.texte}</Avis>}</div>}
    <section className="pile"><h2>Pages</h2>
      {pages.length ? <ol className="scan-pages">{pages.map((p, i) => <Vignette key={p.id} p={p} n={i + 1} total={pages.length} />)}</ol> : <p className="second">Ce document n’a plus de page.</p>}
      <div className="scan-ajout"><BoutonsAjout a={a} suite={pages.length > 0} /></div>{a.erreur && <Avis ton="erreur" icone="warning-circle">{a.erreur}</Avis>}</section>
    <section className="pile" style={{ maxInlineSize: 480 }}><h2>Rangement</h2>
      <label className="champ"><span>Nom</span><input className="saisie" maxLength={80} value={titre ?? doc.titre} onChange={(e) => setTitre(e.target.value)} onBlur={() => { const t = titre?.trim(); if (t && t !== doc.titre) void renommer(id, t).then(() => setTitre(undefined)); else setTitre(undefined) }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} /></label>
      <label className="champ"><span>Matière</span><select className="saisie" value={doc.matiere ?? ''} onChange={(e) => void classer(id, e.target.value)}><option value="">Aucune</option>{matieresDe(doc.classe).map((m) => <option key={m.id} value={m.id}>{m.nom}</option>)}</select></label>
      {demande ? <div className="vide" role="alert"><p>Supprimer ce document et ses pages de ce téléphone ? Cette action est définitive.</p><div className="rangee"><button className="btn danger" onClick={() => void supprimer(id).then(() => aller('/numeriser', { replace: true }))}>Supprimer</button><button className="btn" onClick={() => setDemande(false)}>Garder</button></div></div>
        : <div><button className="btn danger" onClick={() => setDemande(true)}><Icone nom="trash" />Supprimer le document</button></div>}</section>
  </div></>
}
function Vignette({ p, n, total }: { p: PageScannee; n: number; total: number }) {
  const u = useUrl(p.rendu); const [sur, setSur] = useState(false)
  return <li className="scan-page">
    <Link to={`/numeriser/${p.document}/${p.id}`} aria-label={`Ouvrir la page ${n}`}>{u && <img src={u} alt="" />}</Link>
    {sur ? <div className="scan-sur"><p className="petit">Supprimer la page {n} ?</p><button className="btn danger" onClick={() => void supprimerPage(p.document, p.id)}>Supprimer</button><button className="btn" onClick={() => setSur(false)}>Garder</button></div>
      : <div className="scan-outils"><strong>{n}</strong>
        <button className="btn discret carre" aria-label={`Avancer la page ${n}`} disabled={n === 1} onClick={() => void deplacer(p.document, p.id, -1)}><Icone nom="caret-left" /></button>
        <button className="btn discret carre" aria-label={`Reculer la page ${n}`} disabled={n === total} onClick={() => void deplacer(p.document, p.id, 1)}><Icone nom="caret-right" /></button>
        <button className="btn discret carre" aria-label={`Supprimer la page ${n}`} onClick={() => setSur(true)}><Icone nom="trash" /></button></div>}
  </li>
}
