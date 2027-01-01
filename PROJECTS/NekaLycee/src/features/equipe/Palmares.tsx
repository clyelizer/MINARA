import { useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { CLASSES, pluriel } from '@/data'
import { nouvelId } from '@/store/db'
import { Avis, Etiquette, Icone, Vide } from '@/ui'
import { Champ, LienExterne, Page, TiroirMotif, dateCourte, nomDe, useOperation } from './commun'
import { COLONNES, ORDRE_MENTIONS, analyser, echantillon, lireFichier, type Lecture } from './importer'
import { peut, type ImportPalmares, type LigneLycee } from './regles'
import { SERVEUR } from '@/store/serveur'
import { importer, trancherImport } from './store'

const ETAT = { submitted: 'À publier', published: 'Publié', rejected: 'Refusé' } as const
const SERIES = CLASSES.filter((c) => c.niveau === 'TERM').map((c) => c.code)
const RETOUR = { vers: '/equipe/palmares', texte: 'Imports du palmarès' }
const admis = (l: LigneLycee[]) => l.reduce((s, x) => s + x.admis, 0)

export const ListeImports = () => (
  <Page titre="Imports du palmarès" sous="Une personne saisit, une autre publie" action={({ moi }) => peut(moi, 'ranking.edit') && <Link className="btn principal" to="/equipe/palmares/nouveau"><Icone nom="upload-simple" />Importer une liste</Link>}>
    {({ etat }) => etat.imports.length ? <ul className="lignes">{[...etat.imports].reverse().map((i) => <li key={i.id} className="ligne"><Link to={`/equipe/palmares/${i.id}`}><span className="txt"><strong>Session {i.session}, {i.document}</strong><span>{pluriel(admis(i.lycees), 'admis', 'admis')}, {pluriel(i.lycees.length, 'lycée')}. {nomDe(etat, i.saisiPar)}</span></span><Etiquette ton={i.etat === 'published' ? 'ok' : i.etat === 'rejected' ? 'at' : undefined}>{ETAT[i.etat]}</Etiquette><Icone nom="caret-right" /></Link></li>)}</ul> : <Vide>Aucun import. Les effectifs apparaîtront ici après l’analyse d’une liste.</Vide>}
  </Page>
)

function Lycees({ l }: { l: LigneLycee[] }) {
  const [n, setN] = useState(20)
  return <div className="pile"><ul className="lignes eq-lycees">{l.slice(0, n).map((x) => <li key={x.code}><strong>{x.code}</strong><span>{x.admis} admis</span><span className="second petit">{SERIES.filter((s) => x.series[s]).map((s) => [s, x.series[s]] as const).map(([s, k]) => `${s} ${k}`).join(', ')}<br />{x.mentions ? ORDRE_MENTIONS.filter((m) => x.mentions![m]).map((m) => `${m} ${x.mentions![m]}`).join(', ') : 'Mentions non gardées : moins de 5 admis'}</span></li>)}</ul>
    {l.length > n && <div><button type="button" className="btn" onClick={() => setN(n + 20)}>Afficher 20 lycées de plus</button></div>}</div>
}

export const NouvelImport = () => <Page titre="Importer une liste" retour={RETOUR}>{({ moi }) => peut(moi, 'ranking.edit') ? <Import key={moi.id} moi={moi.id} /> : <Vide>Ce compte ne peut pas importer de résultats.{!SERVEUR && ' Choisissez le Compte Palmarès.'}</Vide>}</Page>
function Import({ moi }: { moi: string }) {
  const [v, set] = useState({ session: '2026', document: '', url: '', total: '' })
  const [texte, setTexte] = useState('')
  const [fichier, setFichier] = useState('')
  const [lu, setLu] = useState<Lecture | null>(null)
  const [tente, setTente] = useState(false)
  const resultat = useRef<HTMLDivElement>(null)
  const { lancer, occupe, retour } = useOperation()
  const aller = useNavigate()
  const session = Number(v.session), total = Number(v.total)
  let urlOk = false
  try { urlOk = /^https?:$/.test(new URL(v.url).protocol) } catch { /* adresse illisible */ }
  const err = tente ? { session: /^20\d\d$/.test(v.session) ? '' : 'Indiquez une année.', document: v.document.trim() ? '' : 'Nommez le document officiel.', url: urlOk ? '' : 'Indiquez l’adresse complète de la page officielle.', total: /^\d+$/.test(v.total) && total > 0 ? '' : 'Indiquez le nombre total d’admis du document.' } : { session: '', document: '', url: '', total: '' }
  const analyse = (t: string) => {
    const r = analyser(t); setLu(r)
    // Données personnelles détectées : le texte quitte aussitôt la mémoire de l'écran.
    if (!r.ok && r.personnel) { setTexte(''); setFichier('') }
    requestAnimationFrame(() => resultat.current?.focus())
  }
  const ouvrir = async (f?: File) => {
    if (!f) return
    if (f.size > 5e6) { setLu({ ok: false, personnel: false, erreurs: ['Le fichier dépasse 5 Mo.'] }); return }
    setTexte(''); setFichier(f.name); analyse(await lireFichier(f))
  }
  const ecart = lu?.ok && /^\d+$/.test(v.total) ? lu.total - total : null
  const deposer = async (f: HTMLFormElement) => {
    setTente(true)
    if (!lu?.ok) return
    if (!urlOk || !v.document.trim() || !/^20\d\d$/.test(v.session) || !(total > 0)) { requestAnimationFrame(() => f.querySelector<HTMLElement>('[aria-invalid=true]')?.focus()); return }
    const id = nouvelId()
    if (await lancer(() => importer(moi, { id, session, document: v.document.trim(), url: v.url, total, libres: lu.libres, lycees: lu.lycees }))) aller(`/equipe/palmares/${id}`, { replace: true })
  }
  const champ = (k: keyof typeof v, p?: object) => <input className="saisie" {...p} value={v[k]} aria-invalid={!!err[k]} onChange={(e) => set({ ...v, [k]: e.target.value })} />
  return (
    <form className="eq-form" noValidate onSubmit={(e) => { e.preventDefault(); void deposer(e.currentTarget) }}>
      <Avis icone="shield-check">Aucun nom, prénom ni date de naissance. Préparez un fichier avec ces quatre colonnes seulement : {COLONNES.join(', ')}. L’analyse se fait sur cet appareil et seuls les effectifs sont gardés.</Avis>
      <div className="grille-2">
        <Champ nom="Session" erreur={err.session}>{champ('session', { inputMode: 'numeric' })}</Champ>
        <Champ nom="Total d’admis du document" aide="Candidats libres compris." erreur={err.total}>{champ('total', { inputMode: 'numeric' })}</Champ>
      </div>
      <Champ nom="Document officiel" erreur={err.document}>{champ('document')}</Champ>
      <Champ nom="Page officielle" aide="Jamais un lien direct vers une liste nominative." erreur={err.url}>{champ('url', { type: 'url', placeholder: 'https://' })}</Champ>
      <div className="pile">
        <Champ nom="Contenu CSV" aide="Statut : R pour régulier, CL pour candidat libre."><textarea className="saisie" spellCheck={false} value={texte} placeholder={COLONNES.join(';')} onChange={(e) => { setTexte(e.target.value); setLu(null); setFichier('') }} /></Champ>
        <div className="rangee">
          <button type="button" className="btn" disabled={!texte.trim()} onClick={() => analyse(texte)}>Analyser le texte</button>
          <label className="btn eq-fichier"><Icone nom="upload-simple" />Choisir un fichier CSV<input type="file" accept=".csv,.tsv,.txt,text/csv" onChange={(e) => { void ouvrir(e.target.files?.[0]); e.target.value = '' }} /></label>
        </div>
      </div>
      <div ref={resultat} tabIndex={-1} role="status" style={{ outline: 'none' }} className="pile">
        {lu && !lu.ok && <Avis ton="erreur" icone="warning-circle"><strong>Import refusé.</strong> {lu.erreurs.map((x, i) => <p key={i}>{x}</p>)}{lu.personnel && <p>Le contenu a été effacé de cet écran. Rien n’a été enregistré.</p>}</Avis>}
        {lu?.ok && <><h2>Aperçu{fichier && ` de ${fichier}`}</h2>
          <p>{pluriel(lu.total, 'ligne')} : {admis(lu.lycees)} admis dans {pluriel(lu.lycees.length, 'lycée')}, {pluriel(lu.libres, 'candidat libre exclu', 'candidats libres exclus')}.</p>
          {ecart === null ? <Avis>Indiquez le total du document pour contrôler l’import.</Avis> : ecart === 0 ? <Avis icone="check-circle">Le total correspond au document.</Avis> : <Avis ton="erreur" icone="warning-circle">Le fichier compte {lu.total} lignes et le document {total}. Corrigez l’écart avant d’enregistrer.</Avis>}
          <Lycees l={lu.lycees} /></>}
      </div>
      {retour}
      {lu?.ok && <div><button className="btn principal" disabled={occupe || (ecart !== null && ecart !== 0)}>Envoyer pour publication</button></div>}
    </form>
  )
}

export const FicheImport = () => {
  const { id } = useParams()
  return <Page titre="Import du palmarès" retour={RETOUR}>{({ etat, moi }) => {
    const i = etat.imports.find((x) => x.id === id)
    if (!i) return <Vide>Cet import n’existe pas.</Vide>
    return <div className="pile-l">
      <dl className="eq-infos lecture"><dt>État</dt><dd><Etiquette ton={i.etat === 'published' ? 'ok' : i.etat === 'rejected' ? 'at' : undefined}>{ETAT[i.etat]}</Etiquette></dd><dt>Document</dt><dd>{i.document}, session {i.session}</dd><dt>Page officielle</dt><dd><LienExterne url={i.url} /></dd>
        <dt>Saisi par</dt><dd>{nomDe(etat, i.saisiPar)}, {dateCourte(i.le)}</dd><dt>Contrôle</dt><dd>{i.total} lignes, dont {pluriel(i.libres, 'candidat libre exclu', 'candidats libres exclus')}</dd>
        {i.decidePar && <><dt>{i.etat === 'published' ? 'Publié par' : 'Refusé par'}</dt><dd>{nomDe(etat, i.decidePar)}{i.motif && ` : ${i.motif}`}</dd></>}</dl>
      {i.etat === 'submitted' && (!peut(moi, 'ranking.publish') ? <Avis>La publication revient à une autre personne{!SERVEUR && ' : Compte Publication, par exemple'}.</Avis> : i.saisiPar === moi.id ? <Avis icone="lock-simple">Ce compte a saisi ces résultats. Une autre personne doit les publier.</Avis> : <Decision key={moi.id} i={i} moi={moi.id} />)}
      {i.etat === 'published' && <Avis icone="check-circle">{SERVEUR ? 'Approuvé et gardé dans la base. Les élèves le verront quand chaque code sera relié à un lycée confirmé.' : 'Publié dans cette démonstration. Le palmarès montré aux élèves ne change pas.'}</Avis>}
      <section className="pile"><h2>Effectifs par lycée</h2><p className="second">Un code reste invisible du public tant qu’il n’est pas relié à un lycée confirmé.</p><Lycees l={i.lycees} /></section>
    </div>
  }}</Page>
}
function Decision({ i, moi }: { i: ImportPalmares; moi: string }) {
  const [relu, setRelu] = useState(false)
  const [refus, setRefus] = useState(false)
  const { lancer, occupe, retour } = useOperation()
  const ech = echantillon(i.lycees)
  return <section className="pile lecture"><h2>Contrôle avant publication</h2>
    <p>Comparez {ech.length > 1 ? 'ces lycées' : 'ce lycée'} au document officiel : <strong>{ech.map((x) => `${x.code} (${x.admis} admis)`).join(', ')}</strong>.</p>
    <label className="choix"><input type="checkbox" checked={relu} onChange={(e) => setRelu(e.target.checked)} /><strong>Les chiffres correspondent au document</strong></label>
    {retour}
    <div className="rangee"><button type="button" className="btn principal" disabled={occupe || !relu} onClick={() => void lancer(() => trancherImport(moi, i.id, { publier: true, echantillonRelu: relu }))}>Publier</button><button type="button" className="btn danger" onClick={() => setRefus(true)}>Refuser</button></div>
    <TiroirMotif ouvert={refus} fermer={() => setRefus(false)} titre="Refuser l’import" bouton="Refuser" aide="La personne qui a saisi les résultats verra ce texte." valider={(m) => lancer(() => trancherImport(moi, i.id, { publier: false, motif: m }))} />
  </section>
}
