import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { CLASSES, classe, matiere, matieresDe, normaliser, pluriel } from '@/data'
import { GENRES, type GenreDocument } from '@/data/documents'
import { ExerciceLu } from '@/ui/Exercice'
import { Markdown } from '@/ui/Markdown'
import { Avis, Chargement, Etiquette, Icone, Onglets, Vide } from '@/ui'
import { Champ, dateHeure, ETATS, LienExterne, nomDe, Page, TiroirMotif, tonEtat, useOperation, type Contexte } from './commun'
import { depuisTexte, depuisZip, preparerDepot, type Depot } from './depot'
import { actionsDocument, agirDocument, controler, creerDocument, enregistrerFiche, FICHE_VIDE, jeton, modifiable, NOMS, PERMISSION, revenir, RUBRIQUES, useDossier, useListe, type Controle, type Dossier, type FicheDocument } from './documents'
import { DROITS, peut, Refus, type Droits, type EtatRessource } from './regles'
import { lireZip } from './zip'

const LISTE = { vers: '/equipe/contenus', texte: 'Contenus' }
const genres = Object.keys(RUBRIQUES) as GenreDocument[]
const Etat = ({ e }: { e: EtatRessource }) => <Etiquette ton={tonEtat(e)}>{ETATS[e].replace('Publiée', 'En ligne')}</Etiquette>
export const Erreur = ({ e, recharger }: { e: unknown; recharger: () => void }) => <div className="pile"><Avis ton="erreur" icone="warning-circle">{(e as Error).message}</Avis><div><button type="button" className="btn" onClick={recharger}><Icone nom="arrow-clockwise" />Réessayer</button></div></div>

export const ListeContenus = () => <Page titre="Contenus" sous="Tout ce que lisent les élèves vient d’ici">{(c) => <Tous {...c} />}</Page>
const ETAPES: [string, string, EtatRessource[]][] = [['', 'Tous', []], ['brouillon', 'Brouillons', ['draft', 'rejected']], ['relecture', 'En relecture', ['submitted', 'review_pedagogy', 'review_rights', 'approved']], ['ligne', 'En ligne', ['published']], ['retire', 'Retirés', ['withdrawn']]]
function Tous({ moi }: Contexte) {
  const { donnees, erreur, recharger } = useListe(), [p, set] = useSearchParams(), [n, setN] = useState(30)
  const g = (genres.includes(p.get('type') as GenreDocument) ? p.get('type') : 'lecon') as GenreDocument, etape = p.get('etape') ?? '', c = p.get('classe') ?? '', q = p.get('q') ?? '', aFaire = p.get('reste') ?? ''
  const choisir = (k: string, v: string) => { const x = new URLSearchParams(p); if (v) x.set(k, v); else x.delete(k); set(x, { replace: true }); setN(30) }
  if (erreur) return <Erreur e={erreur} recharger={recharger} />
  if (!donnees) return <Chargement />
  const mots = normaliser(q).split(' ').filter(Boolean), etats = ETAPES.find((e) => e[0] === etape)?.[2] ?? []
  const l = donnees.filter((d) => d.genre === g && (!etats.length || etats.includes(d.etat)) && (!c || (c === 'aucune' ? !d.classes.length : d.classes.includes(c))) && (!aFaire || (aFaire === 'decoupe' ? d.alertes.length > 0 : aFaire === 'pret' ? !d.alertes.length && d.classes.length > 0 && d.matieres.length > 0 : d.aVerifier.some((x) => x.startsWith(aFaire)))) && mots.every((m) => normaliser(`${d.titre} ${d.indice ?? ''} ${d.annee ?? ''}`).includes(m)))
  return <div className="pile-l eq-types">
    <Onglets nom="Type de contenu" actif={g} choisir={(v) => choisir('type', v)} onglets={genres.map((k) => ({ id: k, texte: `${RUBRIQUES[k].nom} ${donnees.filter((d) => d.genre === k).length}` }))}><div className="pile-l">
      <div className="rangee eq-tete"><p className="second">{RUBRIQUES[g].aide}.</p>{peut(moi, PERMISSION[g]) && <Link className="btn principal" to={`/equipe/contenus/ajouter/${g}`}><Icone nom="plus" />Ajouter {RUBRIQUES[g].un}</Link>}</div>
      <div className="eq-filtres">
        <label className="champ"><span>Recherche</span><input className="saisie" type="search" value={q} onChange={(e) => choisir('q', e.target.value)} placeholder="Titre, matière, année" /></label>
        <label className="champ"><span>Étape</span><select className="saisie" value={etape} onChange={(e) => choisir('etape', e.target.value)}>{ETAPES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
        <label className="champ"><span>Classe</span><select className="saisie" value={c} onChange={(e) => choisir('classe', e.target.value)}><option value="">Toutes</option><option value="aucune">À choisir</option>{CLASSES.map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}</select></label>
        <label className="champ"><span>Reste à faire</span><select className="saisie" value={aFaire} onChange={(e) => choisir('reste', e.target.value)}><option value="">Tout</option><option value="pret">Découpe sans alerte, place choisie</option><option value="decoupe">Découpe à contrôler</option><option value="classe">Classe à choisir</option><option value="matière">Matière à choisir</option><option value="corrigé à relier">Corrigé à relier</option></select></label>
      </div>
      <p role="status" className="second">{pluriel(l.length, 'document')}</p>
      {l.length ? <ul className="lignes">{l.slice(0, n).map((d) => <li key={d.id} className="ligne"><Link to={`/equipe/contenus/${d.id}`}><span className="txt"><strong>{d.titre}</strong><span>{[d.classes.map((x) => classe(x)?.court).join(', ') || 'Classe à choisir', [...new Set(d.matieres.map((x) => matiere(x)?.nom))].join(', ') || d.indice, d.annee, d.alertes.length && 'découpe à contrôler'].filter(Boolean).join('. ')}</span></span><Etat e={d.etat} /><Icone nom="caret-right" /></Link></li>)}</ul>
        : <Vide>{donnees.some((d) => d.genre === g) ? 'Aucun document avec ces choix.' : `Pas encore de contenu ici.${peut(moi, PERMISSION[g]) ? ` Ajoutez ${RUBRIQUES[g].un} pour commencer.` : ''}`}</Vide>}
      {l.length > n && <button type="button" className="btn" onClick={() => setN(n + 30)}>Afficher plus, {l.length - n} restants</button>}
    </div></Onglets></div>
}

// ───── Fiche ─────
const basculer = (l: string[], v: string) => (l.includes(v) ? l.filter((x) => x !== v) : [...l, v])
function Choix({ titre, aide, options, l, changer }: { titre: string; aide?: string; options: [string, string][]; l: string[]; changer: (l: string[]) => void }) {
  return <fieldset className="pile eq-choix"><legend className="eq-legende">{titre}</legend>{aide && <small className="second">{aide}</small>}<div className="eq-cases">{options.map(([v, t]) => <label key={v} className="choix"><input type="checkbox" checked={l.includes(v)} onChange={() => changer(basculer(l, v))} /><span>{t}</span></label>)}</div></fieldset>
}
function Champs({ f, maj, plusieurs }: { f: FicheDocument; maj: (x: Partial<FicheDocument>) => void; plusieurs?: boolean }) {
  const ligne = (k: 'titre' | 'annee' | 'session' | 'duree' | 'coefficient' | 'lycee' | 'origine' | 'url' | 'preuve', nom: string, p?: object, aide?: string) => <Champ nom={nom} aide={aide}><input className="saisie" value={f[k]} onChange={(e) => maj({ [k]: e.target.value })} {...p} /></Champ>
  const classer = (classes: string[]) => { const matieres = f.matieres.filter((m) => classes.some((c) => m.startsWith(`${c}-`))); maj({ classes, matieres, chapitres: f.chapitres.filter((c) => matieres.some((m) => c.startsWith(`${m}-`))) }) }
  const chapitres = f.matieres.flatMap((id) => { const m = matiere(id); return m ? m.modules.flatMap((x) => x.chapitres.map((c): [string, string] => [c.id, f.matieres.length > 1 ? `${c.titre} (${classe(m.classe)?.court}, ${m.nom})` : c.titre])) : [] })
  const epreuve = f.type === 'examen' || f.type === 'devoir'
  return <>
    {!plusieurs && ligne('titre', 'Titre', { required: true, minLength: 5 })}
    <Champ nom="Type"><select className="saisie" value={f.type} onChange={(e) => maj({ type: e.target.value as GenreDocument })}>{genres.map((k) => <option key={k} value={k}>{GENRES[k]}</option>)}</select></Champ>
    <Choix titre="Classes" aide="Plusieurs choix possibles : le contenu n’est enregistré qu’une fois." options={CLASSES.map((c) => [c.id, c.nom])} l={f.classes} changer={classer} />
    {f.classes.length > 0 && <Choix titre="Matières" options={f.classes.flatMap((c) => matieresDe(c).map((m): [string, string] => [m.id, f.classes.length > 1 ? `${m.nom} (${classe(c)?.court})` : m.nom]))} l={f.matieres} changer={(matieres) => maj({ matieres, chapitres: f.chapitres.filter((c) => matieres.some((m) => c.startsWith(`${m}-`))) })} />}
    {chapitres.length > 0 && !plusieurs && <details className="eq-plus" open={f.chapitres.length > 0}><summary>Chapitres de tout le document ({f.chapitres.length})</summary><Choix titre="Chapitres" aide="Chaque exercice peut aussi avoir le sien, dans « Relire et découper »." options={chapitres} l={f.chapitres} changer={(x) => maj({ chapitres: x })} /></details>}
    <div className="grille-2">{!plusieurs && ligne('annee', 'Année, facultative', { inputMode: 'numeric', pattern: '(19|20)[0-9]{2}' })}{epreuve && ligne('session', 'Session, facultative')}{epreuve && ligne('duree', 'Durée en minutes, facultative', { inputMode: 'numeric', pattern: '[0-9]{1,3}' })}{epreuve && ligne('coefficient', 'Coefficient, facultatif', { inputMode: 'decimal', pattern: '[0-9]{1,2}([.][0-9])?' })}</div>
    {ligne('lycee', 'Lycée d’origine, facultatif')}
    <h2>Source et droits</h2>
    {ligne('origine', 'Document ou site d’origine')}{ligne('url', 'Adresse web, facultative', { type: 'url', placeholder: 'https://' })}
    <Champ nom="Droit de diffuser" aide="Il faut un droit établi et sa preuve avant de publier."><select className="saisie" value={f.droits} onChange={(e) => maj({ droits: e.target.value as Droits })}>{Object.entries(DROITS).filter(([k]) => k !== 'link_only' || f.droits === k).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></Champ>
    {ligne('preuve', 'Preuve du droit', {}, 'Courrier, licence, date. Reste dans l’équipe.')}
  </>
}
export function FicheEdition() {
  const { id = '' } = useParams()
  return <Page titre="Modifier la fiche" retour={{ vers: `/equipe/contenus/${id}`, texte: 'Document' }}>{({ moi }) => <Charge id={id}>{(d) => modifiable({ ...d, genre: d.doc.genre }, moi) ? <FormulaireFiche key={d.doc.version} d={d} /> : <Vide>Cette fiche ne se modifie pas à cette étape.</Vide>}</Charge>}</Page>
}
function FormulaireFiche({ d }: { d: Dossier }) {
  const [f, set] = useState(d.fiche), { lancer, occupe, retour } = useOperation(), aller = useNavigate(), tout = useListe().donnees ?? []
  const sujets = tout.filter((x) => x.id !== d.doc.id && x.genre !== 'lecon' && x.genre !== 'quiz' && (!f.classes.length || x.classes.some((c) => f.classes.includes(c))))
  return <form className="eq-form" onSubmit={(e) => { e.preventDefault(); void lancer(async () => { await enregistrerFiche(d.doc.id, d.doc.version, f) }).then((bon) => { if (bon) aller(`/equipe/contenus/${d.doc.id}`, { replace: true }) }) }}>
    {d.indice && !f.matieres.length && <Avis>Matière lue dans le document : {d.indice}.</Avis>}
    <Champs f={f} maj={(x) => set({ ...f, ...x })} />
    <Champ nom="Ce document est le corrigé de" aide="Facultatif. Le corrigé d’un exercice se colle dans « Relire et découper »."><select className="saisie" value={f.corrige_de} onChange={(e) => set({ ...f, corrige_de: e.target.value })}><option value="">Aucun</option>{sujets.slice(0, 400).map((x) => <option key={x.id} value={x.id}>{x.titre}{x.annee ? ` (${x.annee})` : ''}</option>)}</select></Champ>
    {retour}<div className="rangee"><button className="btn principal" disabled={occupe}>Enregistrer la fiche</button></div></form>
}

// ───── Ajout ─────
export function Ajout() {
  const g = useParams().genre as GenreDocument
  return <Page titre={RUBRIQUES[g] ? `Ajouter ${RUBRIQUES[g].un}` : 'Ajouter'} retour={{ vers: `/equipe/contenus?type=${g}`, texte: 'Contenus' }}>{({ moi }) => !RUBRIQUES[g] ? <Vide>Ce type de contenu n’existe pas.</Vide> : peut(moi, PERMISSION[g]) ? <Depose key={g} g={g} /> : <Vide>Ce compte n’a pas la permission d’ajouter ce type de contenu.</Vide>}</Page>
}
const MODELE_QUIZ = 'Question 1\nQuelle est la capitale du Mali ?\n- [ ] Ségou\n- [x] Bamako\n- [ ] Kayes'
function Depose({ g }: { g: GenreDocument }) {
  const [texte, setTexte] = useState(''), [lots, setLots] = useState<Depot[]>([]), [f, set] = useState<FicheDocument>({ ...FICHE_VIDE, type: g }), [noms, setNoms] = useState<string[]>([]), [avance, setAvance] = useState('')
  const lire = useOperation(), envoi = useOperation(), aller = useNavigate()
  const poser = (l: Depot[]) => { setLots(l); setNoms(l.map((d) => d.titre)); if (l.length === 1) set((x) => ({ ...x, titre: l[0].titre, annee: l[0].annee ? String(l[0].annee) : x.annee })) }
  const ouvrir = (fs: File[]) => void lire.lancer(async () => {
    try {
      const l: Depot[] = [], images = new Map<string, { nom: string; octets: Uint8Array<ArrayBuffer> }>()
      for (const x of fs) if (/^image\//.test(x.type)) images.set(x.name, { nom: x.name, octets: new Uint8Array(await x.arrayBuffer()) })
      for (const x of fs) {
        if (/\.zip$/i.test(x.name)) l.push(...depuisZip(await lireZip(x)))
        else if (/\.(md|markdown|txt)$/i.test(x.name)) { if (x.size > 5e6) throw new Error(`${x.name} dépasse 5 Mo.`); l.push(depuisTexte(await x.text(), x.name, '', images)) }
        else if (!/^image\//.test(x.type)) throw new Error(`${x.name} : choisissez un fichier .md ou .zip.`)
      }
      if (!l.length) throw new Error('Aucun texte trouvé. Choisissez un fichier .md, avec ses images, ou un .zip.')
      poser(l)
    } catch (e) { throw new Refus((e as Error).message) }
  })
  const enregistrer = () => envoi.lancer(async () => {
    let id = ''
    for (let i = 0; i < lots.length; i++) {
      setAvance(lots.length > 1 ? `${i + 1} sur ${lots.length}` : 'Images et texte')
      try { const p = await preparerDepot(lots[i]); id = await creerDocument(p.depot, p.images, { ...f, titre: lots.length > 1 ? noms[i] : f.titre, annee: lots.length > 1 ? String(lots[i].annee ?? '') : f.annee }) }
      catch (e) { setLots(lots.slice(i)); setNoms(noms.slice(i)); throw e instanceof Refus ? new Refus(i ? `${i} document(s) enregistré(s). Le suivant a été refusé : ${e.message}` : e.message) : new Refus((e as Error).message) } finally { setAvance('') }
    }
    aller(lots.length > 1 ? `/equipe/contenus?type=${f.type}&etape=brouillon` : `/equipe/contenus/${id}/texte`, { replace: true })
  })
  const n = lots.reduce((s, d) => s + d.exercices.length, 0), images = lots.reduce((s, d) => s + d.images.length, 0)
  if (!lots.length) return <div className="eq-form">
    <label className="eq-depot eq-fichier" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); ouvrir([...e.dataTransfer.files]) }}><Icone nom="upload-simple" /><strong>Choisir un fichier .md ou .zip</strong><span className="second">Ou glissez-le ici. Le .zip contient le texte et son dossier d’images.</span><input type="file" multiple accept=".md,.markdown,.txt,.zip,image/*" onChange={(e) => { ouvrir([...(e.target.files ?? [])]); e.target.value = '' }} /></label>
    {lire.occupe && <Chargement n={1} />}{lire.retour}
    <Champ nom="Ou coller le texte" aide={g === 'quiz' ? 'Chaque question : l’énoncé, puis « - [ ] » devant un choix et « - [x] » devant la bonne réponse.' : 'En markdown. Les formules s’écrivent entre $.'}><textarea className="saisie eq-texte" value={texte} onChange={(e) => setTexte(e.target.value)} placeholder={g === 'quiz' ? MODELE_QUIZ : ''} /></Champ>
    <div><button type="button" className="btn principal" disabled={!texte.trim()} onClick={() => poser([depuisTexte(texte)])}>Continuer</button></div></div>
  return <form className="eq-form" onSubmit={(e) => { e.preventDefault(); void enregistrer() }}>
    <Avis icone="check-circle">{lots.length > 1 ? `${lots.length} documents, ` : ''}{pluriel(n, g === 'lecon' && n === 1 ? 'texte' : 'exercice')} et {pluriel(images, 'image')} trouvés. Vous pourrez corriger la découpe juste après.</Avis>
    {lots.flatMap((d, i) => [...d.alertes, ...(d.manquantes.length ? [`image absente : ${d.manquantes.slice(0, 5).join(', ')}`] : [])].map((a) => <Avis key={`${i}${a}`} ton="at" icone="warning-circle">{lots.length > 1 && `${noms[i]} : `}{a}</Avis>)).slice(0, 8)}
    {lots.length > 1 && <fieldset className="pile"><legend className="eq-legende">Titres</legend>{noms.map((t, i) => <input key={i} className="saisie" aria-label={`Titre du document ${i + 1}`} value={t} required minLength={5} onChange={(e) => setNoms(noms.map((x, j) => (j === i ? e.target.value : x)))} />)}</fieldset>}
    <Champs f={f} maj={(x) => set({ ...f, ...x })} plusieurs={lots.length > 1} />
    {envoi.retour}{avance && <p role="status" className="second">Enregistrement : {avance}…</p>}
    <div className="rangee"><button className="btn principal" disabled={envoi.occupe}>Enregistrer en brouillon</button><button type="button" className="btn" disabled={envoi.occupe} onClick={() => setLots([])}>Recommencer</button></div></form>
}

// ───── Un document ─────
export function Charge({ id, children }: { id: string; children: (d: Dossier) => ReactNode }) {
  const { donnees, erreur, recharger } = useDossier(id)
  if (erreur) return <Erreur e={erreur} recharger={recharger} />
  if (donnees === undefined) return <Chargement />
  return donnees && donnees.doc.id === id ? children(donnees) : <Vide action={<Link className="btn" to="/equipe/contenus">Voir les contenus</Link>}>Ce document n’existe pas.</Vide>
}
export function DocumentEquipe() {
  const { id = '' } = useParams()
  return <Page titre="Document" retour={LISTE}>{(c) => <Charge id={id}>{(d) => <Detail key={id} d={d} {...c} />}</Charge>}</Page>
}
function Detail({ d, etat, moi }: { d: Dossier } & Contexte) {
  const { lancer, occupe, retour } = useOperation(), [demande, setDemande] = useState<'refuser' | 'retirer' | null>(null), [ctl, setCtl] = useState<Controle | null>(null), [vus, setVus] = useState(10)
  const { doc, fiche: f } = d, id = doc.id, possibles = actionsDocument({ ...d, genre: doc.genre }, moi), corrige = modifiable({ ...d, genre: doc.genre }, moi)
  const faire = (a: (typeof possibles)[number], motif?: string) => lancer(async () => {
    if (a === 'envoyer' || a === 'publier') { const c = await controler(doc.genre, doc.consignes, doc.exercices.map((e) => ({ titre: e.titre, markdown: e.markdown, corrige: e.solution })), doc.images.map((i) => i.nom)); setCtl(c); if (c.bloque.length) throw new Refus('Corrigez d’abord les points bloquants ci-dessous.') }
    await agirDocument(id, a, motif)
  })
  const bon = (g: 'contenu' | 'droits') => d.avis.findLast((a) => a.genre === g && a.bon), refus = d.etat === 'rejected' ? d.avis.findLast((a) => !a.bon) : undefined
  const etapes: [boolean, string][] = [[!['draft', 'rejected'].includes(d.etat), 'Envoyé en relecture'], [!!bon('contenu') && d.etat !== 'draft', bon('contenu') ? `Contenu approuvé par ${nomDe(etat, bon('contenu')!.par)}, ${dateHeure(bon('contenu')!.le)}` : 'Relecture du contenu'], [!!bon('droits') && d.etat !== 'draft', bon('droits') ? `Droits approuvés par ${nomDe(etat, bon('droits')!.par)}, ${dateHeure(bon('droits')!.le)}` : 'Relecture des droits'], [d.etat === 'published', d.etat === 'published' ? 'En ligne' : 'Publication']]
  return <div className="pile-l">
    <section className="pile lecture"><div><Etat e={d.etat} /></div><h2>{doc.titre}</h2>
      {refus && <Avis ton="at" icone="warning-circle">Correction demandée par {nomDe(etat, refus.par)} : {refus.motif}</Avis>}{d.etat === 'withdrawn' && d.retrait && <Avis ton="at" icone="warning-circle">Retiré : {d.retrait}</Avis>}
      {d.alertes.length > 0 && d.etat !== 'published' && <Avis ton="at" icone="warning-circle">Découpe à contrôler : {d.alertes.join(' ; ')}.</Avis>}{f.a_verifier.length > 0 && <Avis icone="info">À compléter : {f.a_verifier.join(' ; ')}.</Avis>}
      {retour}{ctl && <ListeControle c={ctl} />}
      <div className="rangee">{corrige && <Link className="btn principal" to={`/equipe/contenus/${id}/texte`}><Icone nom="note-pencil" />Relire et découper</Link>}{corrige && <Link className="btn" to={`/equipe/contenus/${id}/fiche`}><Icone nom="pencil-simple" />Modifier la fiche</Link>}
        {possibles.map((a) => a === 'refuser' || a === 'retirer' ? <button key={a} type="button" className="btn danger" disabled={occupe} onClick={() => setDemande(a)}>{NOMS[a]}</button> : <button key={a} type="button" className={`btn ${corrige ? '' : 'principal'}`} disabled={occupe} onClick={() => void faire(a)}>{NOMS[a]}</button>)}
        {d.etat === 'published' && <Link className="btn" to={doc.genre === 'examen' || doc.genre === 'devoir' ? `/examens/${id}` : `/bibliotheque/lire/${id}`}>Voir comme un élève</Link>}</div>
      {!possibles.length && !corrige && d.etat !== 'published' && <Avis icone="lock-simple">{d.auteurs.includes(moi.id) ? 'La suite revient à une autre personne : qui a écrit dans un document ne le relit pas et ne le publie pas.' : 'Ce compte n’a rien à faire à cette étape.'}</Avis>}
    </section>
    <dl className="eq-infos lecture"><dt>Type</dt><dd>{GENRES[doc.genre]}</dd><dt>Classes</dt><dd>{doc.classes.map((x) => classe(x)?.nom).join(', ') || 'À choisir'}</dd><dt>Matières</dt><dd>{[...new Set(doc.matieres.map((x) => matiere(x)?.nom))].join(', ') || (d.indice ? `À choisir. Lue dans le document : ${d.indice}` : 'À choisir')}</dd>
      {(f.annee || f.session) && <><dt>Session</dt><dd>{[f.session, f.annee].filter(Boolean).join(' ')}</dd></>}{(f.duree || f.coefficient) && <><dt>Épreuve</dt><dd>{[f.duree && `${f.duree} minutes`, f.coefficient && `coefficient ${f.coefficient}`].filter(Boolean).join(', ')}</dd></>}
      <dt>Origine</dt><dd>{f.origine || 'Non précisée'}{f.url && <> <LienExterne url={f.url} /></>}</dd><dt>Droits</dt><dd>{DROITS[f.droits]}{f.preuve && `. Preuve : ${f.preuve}`}</dd><dt>Écrit par</dt><dd>{d.auteurs.map((x) => nomDe(etat, x)).join(', ') || 'Import'}</dd><dt>Contenu</dt><dd>{pluriel(doc.exercices.length, 'exercice')}, {pluriel(doc.images.length, 'image')}</dd></dl>
    <section className="pile lecture"><h2>Étapes</h2><ol className="eq-etapes">{etapes.map(([ok, t], i) => <li key={i} className={ok ? 'fait' : ''}><Icone nom={ok ? 'check-circle' : 'circle'} /><span>{t}<span className="sr">{ok ? ', fait' : ', à faire'}</span></span></li>)}</ol></section>
    {d.versions.length > 0 && <details className="eq-plus lecture"><summary>Anciennes versions ({d.versions.length})</summary><ul className="lignes eq-journal">{d.versions.map((v) => <li key={v.id}><strong>{dateHeure(v.le)}</strong><span className="petit second">{nomDe(etat, v.auteur ?? undefined)}, {pluriel(v.exercices, 'exercice')}</span>{corrige && <div><button type="button" className="btn" disabled={occupe} onClick={() => void lancer(async () => { await revenir(id, doc.version, v.id) }, 'Ancienne version remise. La version remplacée est gardée dans cette liste.')}>Revenir à cette version</button></div>}</li>)}</ul></details>}
    <section className="pile"><h2>Aperçu</h2><article className="md-page">{doc.consignes && <Markdown images={doc.images} jeton={jeton}>{doc.consignes}</Markdown>}{doc.exercices.slice(0, vus).map((e, i) => <ExerciceLu key={e.id} e={e} n={i + 1} images={doc.images} jeton={jeton} />)}{doc.exercices.length > vus && <button type="button" className="btn" onClick={() => setVus(vus + 20)}>Voir la suite, {doc.exercices.length - vus} de plus</button>}</article></section>
    <TiroirMotif ouvert={!!demande} fermer={() => setDemande(null)} titre={demande === 'retirer' ? 'Retirer le document' : 'Demander une correction'} bouton={demande === 'retirer' ? 'Retirer' : 'Envoyer la demande'} aide="L’équipe verra ce texte." valider={(m) => faire(demande!, m)} />
  </div>
}
export const ListeControle = ({ c }: { c: Controle }) => c.bloque.length + c.attention.length === 0 ? <Avis icone="check-circle">Aucun problème trouvé dans le texte.</Avis> : <>
  {c.bloque.length > 0 && <Avis ton="erreur" icone="warning-circle"><strong>À corriger avant l’envoi</strong><ul className="puces">{c.bloque.slice(0, 12).map((x) => <li key={x}>{x}</li>)}</ul></Avis>}
  {c.attention.length > 0 && <Avis ton="at" icone="warning-circle"><strong>À regarder</strong><ul className="puces">{c.attention.slice(0, 12).map((x) => <li key={x}>{x}</li>)}</ul>{c.attention.length > 12 && `Et ${c.attention.length - 12} autres.`}</Avis>}</>
