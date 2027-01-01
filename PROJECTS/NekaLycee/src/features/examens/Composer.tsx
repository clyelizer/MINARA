import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import type { Tentative } from '@/store/db'
import { Avis, Chargement, EnTete, Icone, Tiroir } from '@/ui'
import type { Document as Sujet } from '@/data/documents'
import { titreUtile } from '@/ui/Exercice'
import { Markdown } from '@/ui/Markdown'
import { ecoule, horloge, palier, restant } from './chrono'
import { AvecTexte } from './AvecTexte'
import { etapes } from './sujets'
import { aRepondu, cleFeuille, ecrireSecours, effacerSecours, enregistrer, rendre, reprendre, type Modifs } from './tentatives'

export const Composer = () => <AvecTexte>{(s) => <Copie key={s.id} s={s} />}</AvecTexte>
function Copie({ s }: { s: Sujet }) {
  const [t, setT] = useState<Tentative | null | undefined>()
  const [erreur, setErreur] = useState(false)
  useEffect(() => { let vif = true; Promise.all([s.id, ...s.anciens].map((id) => reprendre(id))).then((l) => l.find(Boolean)).then((x) => { if (vif) setT(x ?? null) }, () => { if (vif) setErreur(true) }); return () => { vif = false } }, [s])
  if (erreur) return <><EnTete titre={s.titre} retour={{ vers: `/examens/${s.id}`, texte: 'Quitter' }} /><Avis ton="erreur" icone="warning-circle">Ta copie n’a pas pu être lue sur ce téléphone. Recharge la page pour réessayer.</Avis></>
  if (t === undefined) return <Chargement />
  if (t === null) return <Navigate to={`/examens/${s.id}`} replace />
  if (t.fin) return <Navigate to={`/examens/${s.id}/resultat/${t.id}`} replace />
  return <Epreuve s={s} t={t} />
}

type Etat = { quoi: 'enregistre' | 'en_cours' | 'echec'; le: number }

function Epreuve({ s, t }: { s: Sujet; t: Tentative }) {
  const aller = useNavigate()
  const liste = etapes(s)
  const [reponses, setReponses] = useState<Modifs>(t.reponses)
  const [position, setPosition] = useState(Math.min(t.position ?? 0, liste.length - 1))
  const [etat, setEtat] = useState<Etat | null>(null)
  const [maintenant, setMaintenant] = useState(Date.now())
  const [cache, setCache] = useState(false)
  const [plan, setPlan] = useState(false)
  const [confirmer, setConfirmer] = useState(false)
  const [verrou, setVerrou] = useState<'non' | 'remise' | 'rendue' | 'echec'>('non')

  // `sale` : modifié depuis la dernière écriture. `vol` : écriture en cours, pas encore confirmée.
  const sale = useRef<Modifs>({}), vol = useRef<Modifs>({}), pos = useRef(position), ferme = useRef(false)
  const titreQ = useRef<HTMLHeadingElement>(null), deplace = useRef(false)

  const versResultat = useCallback(() => aller(`/examens/${s.id}/resultat/${t.id}`, { replace: true }), [aller, s.id, t.id])
  const secourir = useCallback(() => ecrireSecours(t.id, { ...vol.current, ...sale.current }, pos.current), [t.id])
  const file = useRef<Promise<unknown>>(Promise.resolve())
  const sauver = useCallback((force = false) => {
    file.current = file.current.then(async () => {
      if (ferme.current || (!force && !Object.keys(sale.current).length)) return
      vol.current = sale.current; sale.current = {}
      try {
        const r = await enregistrer(t.id, vol.current, pos.current)
        vol.current = {}
        if (r?.fin) { ferme.current = true; versResultat(); return }
        if (Object.keys(sale.current).length) return
        effacerSecours(t.id); setEtat({ quoi: 'enregistre', le: Date.now() })
      } catch {
        sale.current = { ...vol.current, ...sale.current }; vol.current = {}
        secourir(); setEtat({ quoi: 'echec', le: Date.now() })
      }
    })
    return file.current
  }, [t.id, secourir, versResultat])

  const remettre = useCallback(async (manuelle: boolean) => {
    ferme.current = true
    setVerrou('remise'); setConfirmer(false); secourir()
    await file.current
    try { await rendre(t.id, { ...vol.current, ...sale.current }); if (manuelle) versResultat(); else { setEtat({ quoi: 'enregistre', le: Date.now() }); setVerrou('rendue') } }
    catch { setVerrou('echec') }
  }, [t.id, secourir, versResultat])

  useEffect(() => {
    document.title = `${s.titre} · NekaLycee`
    const battre = () => { const n = Date.now(); setMaintenant(n); if (!ferme.current && ecoule(t.echeance, n)) void remettre(false) }
    const cacher = () => { if (document.visibilityState === 'hidden') { if (Object.keys(sale.current).length) secourir(); void sauver() } else battre() }
    const partir = () => { if (!ferme.current && Object.keys({ ...vol.current, ...sale.current }).length) secourir(); void sauver() }
    const a = setInterval(battre, 1000), b = setInterval(() => void sauver(), 5000)
    document.addEventListener('visibilitychange', cacher); addEventListener('pagehide', partir)
    battre()
    return () => { clearInterval(a); clearInterval(b); document.removeEventListener('visibilitychange', cacher); removeEventListener('pagehide', partir); void sauver() }
  }, [s.titre, t.echeance, remettre, sauver, secourir])

  useEffect(() => { if (deplace.current) { titreQ.current?.focus({ preventScroll: true }); scrollTo(0, 0) } }, [position])

  const repondre = (cle: string, v: string) => {
    if (ferme.current) return
    setReponses((r) => ({ ...r, [cle]: v })); sale.current = { ...sale.current, [cle]: v }
    secourir(); setEtat({ quoi: 'en_cours', le: 0 })
  }
  const aller2 = (n: number) => { deplace.current = true; pos.current = n; setPosition(n); setPlan(false); void sauver(true) }

  const e = liste[position], q = e.exercice
  const vides = liste.filter((x) => !aRepondu(reponses, x.exercice.id)).length
  const seuil = t.echeance ? palier(t.debut, t.echeance, maintenant) : null
  const bloque = verrou !== 'non'
  const demander = () => { setPlan(false); setConfirmer(true) }

  return (<>
    <h1 className="sr" tabIndex={-1}>{s.titre}</h1>
    <div className="exa-temps">
      <div className="ligne-haut">
        <Link className="btn discret" to={`/examens/${s.id}`}><Icone nom="x" />Quitter</Link>
        {t.echeance ? <div className="exa-chrono">
          <span role="timer" aria-label="Temps restant">{cache ? <span className="second">Temps masqué</span> : <strong>{horloge(restant(t.echeance, maintenant))}</strong>}</span>
          <button type="button" className="btn discret carre" aria-label={cache ? 'Afficher le temps' : 'Masquer le temps'} onClick={() => setCache(!cache)}><Icone nom={cache ? 'eye' : 'eye-slash'} /></button>
        </div> : <span className="second petit">Sans limite de temps</span>}
      </div>
      <p className="exa-alerte" role="status">{seuil && !bloque ? <><Icone nom="clock" />Il reste moins de {seuil} minutes.</> : null}</p>
    </div>

    {verrou !== 'non' && verrou !== 'remise' && <div className="pile" role="alert" style={{ marginBlockEnd: 20 }}>
      {verrou === 'rendue' ? <div className="vide"><h2>Temps écoulé</h2><p>Ta copie est rendue. Toutes tes réponses sont enregistrées sur ce téléphone.</p><button className="btn principal" onClick={versResultat}>Voir ma copie</button></div>
        : <div className="vide"><h2>Ta copie n’est pas encore rendue</h2><p>Le téléphone n’a pas pu l’enregistrer. Tes réponses sont toujours à l’écran : ne ferme pas cette page.</p><button className="btn principal" onClick={() => void remettre(true)}>Réessayer</button></div>}
    </div>}

    <div className="exa-epreuve">
      <article className="a-marge exa-enonce">
        <div className="marge">Exercice<strong>{e.numero}</strong></div>
        <div className="corps"><h2 ref={titreQ} tabIndex={-1} className={titreUtile(q) ? undefined : 'sr'}>{q.titre}</h2>{position === 0 && s.consignes && <details className="exa-voir"><summary>Consignes du sujet</summary><Markdown images={s.images}>{s.consignes}</Markdown></details>}<div className="question"><Markdown key={q.id} images={s.images}>{q.markdown}</Markdown></div></div>
      </article>
      <div className="exa-reponse">
        <label className="champ"><span>Ta réponse</span><textarea className="saisie" value={reponses[q.id] ?? ''} readOnly={bloque} maxLength={30000} onChange={(x) => repondre(q.id, x.target.value)} /></label>
        <label className="choix"><input type="checkbox" checked={!!reponses[cleFeuille(q.id)]} disabled={bloque} onChange={(x) => repondre(cleFeuille(q.id), x.target.checked ? '1' : '')} /><span>J’ai répondu sur ma feuille</span></label>
        <p className={`exa-etat ${etat?.quoi === 'echec' ? 'erreur' : ''}`} role={etat?.quoi === 'echec' ? 'alert' : undefined}>
          <Icone nom={etat?.quoi === 'echec' ? 'warning-circle' : etat?.quoi === 'en_cours' ? 'note-pencil' : 'check'} />
          <span>{etat?.quoi === 'echec' ? 'L’enregistrement a échoué. Nouvel essai dans quelques secondes.' : etat?.quoi === 'en_cours' ? 'Enregistrement…' : `Enregistré sur ce téléphone${etat ? ` à ${new Date(etat.le).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` : ''}`}</span></p>
      </div>
    </div>
    <div className="exa-nav">
      <button type="button" className="btn" onClick={() => setPlan(true)} aria-haspopup="dialog"><Icone nom="list" />{position + 1} sur {liste.length}</button>
      <button type="button" className="btn" disabled={position === 0} onClick={() => aller2(position - 1)}><Icone nom="caret-left" />Précédent</button>
      {position < liste.length - 1 ? <button type="button" className="btn principal" onClick={() => aller2(position + 1)}>Suivant<Icone nom="caret-right" /></button>
        : <button type="button" className="btn principal" disabled={bloque} onClick={demander}>Rendre ma copie</button>}
    </div>

    <Tiroir ouvert={plan} fermer={() => setPlan(false)} titre="Exercices" pied={<button className="btn" disabled={bloque} onClick={demander}>Rendre ma copie</button>}>
      <ul className="lignes">{liste.map((x, i) => { const fait = aRepondu(reponses, x.exercice.id); return (
        <li key={x.exercice.id} className="ligne"><button type="button" className="zone" aria-current={i === position ? 'step' : undefined} onClick={() => aller2(i)}><Icone nom={fait ? 'check-circle' : 'circle'} plein={fait} />
          <span className="txt"><strong>{x.exercice.titre || `Exercice ${x.numero}`}</strong><span>{fait ? 'Réponse enregistrée' : 'Sans réponse'}{i === position ? ', affichée' : ''}</span></span></button></li>) })}</ul>
    </Tiroir>
    <Tiroir ouvert={confirmer} fermer={() => setConfirmer(false)} titre="Rendre ta copie ?" pied={<><button className="btn" onClick={() => setConfirmer(false)}>Continuer</button><button className="btn principal" onClick={() => void remettre(true)}>Rendre</button></>}>
      <p>{vides ? `${vides} ${vides > 1 ? 'exercices sont' : 'exercice est'} sans réponse. ` : 'Tous les exercices ont une réponse. '}Après la remise, tu ne pourras plus modifier ta copie.</p>
    </Tiroir>
  </>)
}
