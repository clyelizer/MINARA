import { useEffect, useState } from 'react'
import { Link, Route, Routes, useParams } from 'react-router-dom'
import { chapitre, chapitresDe, classe, epreuvesDeMatiere, matiere, matieresDe, pluriel, QUIZ, ressourcesCommunes, ressourcesDeChapitre, ressourcesDeMatiere, type Matiere, type Ressource } from '@/data'
import { db } from '@/store/db'
import { marquer, useTravailles } from '@/store/eleve'
import { useClasse } from '@/store/profil'
import { useTelechargements } from '@/store/telechargements'
import { Avis, EnTete, Icone, iconeSure, Onglets, Vide } from '@/ui'
import { ChampNote } from '@/ui/Note'
import { CarteRessource } from '@/ui/Ressource'
import { Telecharger } from '@/ui/Telecharger'
import { etapes, pasRecopie, SUJETS } from '../examens/sujets.demo'
import { ListeQuiz, PageQuiz } from './Quiz'
import { useClasseVue, VoirClasse } from '@/ui/VoirClasse'

const suffixe = (m: Matiere, mienne?: string) => (m.classe === mienne ? '' : `?classe=${m.classe}`)
const NATURE = {
  copie_programme: 'Chapitres relevés sur une copie d’un programme attribué au ministère. À authentifier.',
  plateforme: 'Thèmes relevés sur des sites éducatifs. Le programme officiel reste à obtenir.',
  intitule_seul: 'Le programme de cette matière n’a pas encore été trouvé.',
}

function Matieres() {
  const c = useClasseVue()
  const { donnees: faits } = useTravailles()
  const liste = matieresDe(c.id)
  return <><EnTete titre="Mes cours" sous={c.nom} /><div className="pile-l"><VoirClasse />
    {liste.length ? <ul className="lignes">{liste.map((m) => {
      const ch = chapitresDe(m); const n = ch.filter((x) => faits?.has(x.id)).length; const r = ressourcesDeMatiere(m.id); const sujets = r.filter((x) => x.type === 'exam' || x.type === 'assignment').length + nosSujets(m).length; const videos = r.filter((x) => x.type === 'video').length; const cours = r.filter((x) => x.type === 'course').length
      return <li key={m.id} className="ligne"><Link to={`/cours/${m.id}`}><Icone nom={iconeSure(m.icone)} /><span className="txt"><strong>{m.nom}</strong><span>{[ch.length ? pluriel(ch.length, 'chapitre recensé', 'chapitres recensés') : 'Programme en construction', cours && `${cours} cours`, sujets && pluriel(sujets, 'sujet'), videos && pluriel(videos, 'vidéo'), !sujets && !videos && !cours && r.length && pluriel(r.length, 'ressource'), n && pluriel(n, 'travaillé')].filter(Boolean).join(', ')}</span></span><Icone nom="caret-right" /></Link></li>
    })}</ul> : <Vide action={<Link className="btn" to={`/bibliotheque?classe=${c.id}`}>Voir les sites utiles</Link>}>Les matières de {c.nom} ne sont pas encore recensées.</Vide>}
    {liste.length > 0 && <Avis>Cette liste réunit les matières trouvées à ce jour. Elle n’est pas complète.</Avis>}
  </div></>
}

const ONGLETS = [{ id: 'cours', nom: 'Cours', types: ['course', 'programme'] }, { id: 'exercices', nom: 'Exercices', types: ['exercise'] }, { id: 'sujets', nom: 'Sujets', types: ['exam', 'assignment', 'correction'] }, { id: 'videos', nom: 'Vidéos', types: ['video'] }] as const
type IdOnglet = (typeof ONGLETS)[number]['id']
const du = (ressources: Ressource[], o: (typeof ONGLETS)[number]) => ressources.filter((r) => (o.types as readonly string[]).includes(r.type) && pasRecopie(r))

/** Liste de cartes, vingt par vingt. */
function Cartes({ liste, vide }: { liste: Ressource[]; vide?: string }) {
  const [n, setN] = useState(20)
  const { donnees: dl } = useTelechargements()
  if (!liste.length) return vide ? <Vide>{vide}</Vide> : null
  return <div className="pile">{liste.slice(0, n).map((r) => <CarteRessource key={r.id} r={r} telecharge={dl?.some((t) => t.ressource === r.id)} />)}
    {liste.length > n && <button type="button" className="btn" onClick={() => setN(n + 20)}>Voir la suite, {liste.length - n} de plus</button>}</div>
}

/** Les leçons rédigées d'abord, en lignes : un seul geste pour lire. Les documents d'autres sites ensuite. */
function Lecons({ liste, titres }: { liste: Ressource[]; titres?: boolean }) {
  const { donnees: dl } = useTelechargements()
  const groupes = [...new Set(liste.map((r) => r.groupe ?? ''))]
  return <div className="pile-l">{groupes.map((g) => <section key={g} className="pile">{titres && g && <h2>{g}</h2>}
    <ul className="lignes">{liste.filter((r) => (r.groupe ?? '') === g).map((r) => <li key={r.id} className="ligne"><Link to={`/bibliotheque/lire/${r.interne}`}><Icone nom={(r.type === 'exercise' || /^(Exercices|Série d’exercices)/.test(r.titre)) ? 'pencil-simple' : 'book-open'} /><span className="txt"><strong>{r.titre}</strong>{dl?.some((t) => t.ressource === r.id) && <span>Disponible sans connexion</span>}</span><Icone nom="caret-right" /></Link></li>)}</ul></section>)}
    <p className="prov at"><Icone nom="warning-circle" />{liste.every((r) => r.type === 'exercise') ? 'Exercices repris de feuilles de TD, à relire par un enseignant. Les corrigés viendront plus tard.' : 'Brouillons NekaLycee, à relire par un enseignant'}</p></div>
}
const nosSujets = (m: Matiere) => SUJETS.filter((s) => s.matiere === m.nom && s.classes.includes(m.classe))
const ListeSujets = ({ liste }: { liste: ReturnType<typeof nosSujets> }) => <section className="pile"><h2>À faire dans l’application</h2><ul className="lignes">{liste.map((s) => <li key={s.id} className="ligne"><Link to={`/examens/${s.id}`}><Icone nom="exam" /><span className="txt"><strong>{s.titre}</strong><span>{s.type}, {pluriel(etapes(s).length, 'question')} avec corrigé</span></span><Icone nom="caret-right" /></Link></li>)}</ul></section>
const redige = (r: Ressource) => (r.type === 'course' || r.type === 'exercise') && !!r.interne
function Contenus({ liste, vide, titres }: { liste: Ressource[]; vide?: string; titres?: boolean }) {
  const a = liste.filter(redige), b = liste.filter((r) => !redige(r))
  if (!a.length) return <Cartes liste={b} vide={vide} />
  return <div className="pile-l"><Lecons liste={a} titres={titres} />{b.length > 0 && <section className="pile"><h2>Sur d’autres sites</h2><Cartes liste={b} /></section>}</div>
}

function UneMatiere() {
  const id = useParams().matiere
  const m = matiere(id)
  return m ? <DetailMatiere key={m.id} m={m} /> : <Introuvable />
}
function DetailMatiere({ m }: { m: Matiere }) {
  const mienne = useClasse()
  const { donnees: faits } = useTravailles()
  const { donnees: dl } = useTelechargements()
  const ressources = [...ressourcesDeMatiere(m.id), ...ressourcesCommunes(m.classe)]
  const quiz = QUIZ.filter((q) => q.matiere === m.id)
  const onglets = ONGLETS.map((o) => { const liste = du(ressources, o); const q = o.id === 'exercices' ? quiz : []; const s = o.id === 'sujets' ? nosSujets(m) : []; return { ...o, liste, quiz: q, sujets: s, n: liste.length + q.length + s.length } }).filter((o) => o.n)
  const [onglet, setOnglet] = useState<string>(m.modules.length ? 'chapitres' : onglets[0]?.id ?? 'chapitres')
  const epreuves = epreuvesDeMatiere(m)
  const actif = onglets.find((o) => o.id === onglet)
  return <><EnTete titre={m.nom} sous={classe(m.classe)?.nom} retour={{ vers: `/cours${suffixe(m, mienne?.id)}`, texte: 'Mes cours' }} /><div className="pile-l">
    {epreuves.length > 0 && <p>Au bac : {epreuves.map((e) => `${epreuves.length > 1 ? `${e.epreuve.toLowerCase()}, ` : ''}coefficient ${e.coefficient}, ${e.minutes / 60} h`).join(' ; ')}. <Link to={`/examens/regles?classe=${m.classe}`}>Voir toutes les épreuves</Link><br /><span className="petit second">Texte de 2014, à confirmer pour la session en cours.</span></p>}
    <Telecharger ressources={ressources} texte="Télécharger la matière" />
    <Onglets nom="Contenus de la matière" actif={onglet} choisir={setOnglet} onglets={[{ id: 'chapitres', texte: `Chapitres ${chapitresDe(m).length}` }, ...onglets.map((o) => ({ id: o.id as string, texte: `${o.nom} ${o.n}` }))]}>
      {actif ? <div className="pile-l">{actif.quiz.length > 0 && <ListeQuiz liste={actif.quiz} />}{actif.sujets.length > 0 && <ListeSujets liste={actif.sujets} />}<Contenus key={actif.id} liste={actif.liste} titres /></div> : <div className="pile-l"><Avis icone="warning-circle">{NATURE[m.nature]}</Avis>
        {m.modules.map((mo) => <section key={mo.id} aria-labelledby={mo.id}><h2 id={mo.id} style={{ marginBlockEnd: 12 }}>{mo.titre}</h2>
          <ul className="lignes">{mo.chapitres.map((ch) => {
            const r = ressourcesDeChapitre(ch.id); const hors = r.some((x) => dl?.some((t) => t.ressource === x.id)); const v = r.filter((x) => x.type === 'video').length
            const l = r.filter((x) => redige(x) && x.type === 'course').length, s = r.filter((x) => redige(x) && x.type === 'exercise').length
            const d = [l && pluriel(l, 'leçon'), s && `${s} ${s > 1 ? 'séries' : 'série'} d’exercices`, r.length - v - l - s && pluriel(r.length - v - l - s, 'document'), v && pluriel(v, 'vidéo'), faits?.has(ch.id) && 'travaillé', hors && 'sans connexion'].filter(Boolean).join(', ')
            return <li key={ch.id} className="ligne"><Link to={`/cours/chapitre/${ch.id}`}><Icone nom={faits?.has(ch.id) ? 'check-circle' : 'circle'} plein={faits?.has(ch.id)} /><span className="txt"><strong>{ch.titre}</strong>{d && <span>{d}</span>}</span><Icone nom="caret-right" /></Link></li>
          })}</ul></section>)}
        {!m.modules.length && !onglets.length && <Link className="btn" style={{ justifySelf: 'start' }} to={`/bibliotheque?classe=${m.classe}`}>Voir la bibliothèque</Link>}</div>}
    </Onglets>
  </div></>
}

function UnChapitre() {
  const lieu = chapitre(useParams().chapitre)
  const { donnees: faits } = useTravailles()
  const [choisi, setOnglet] = useState<IdOnglet | null>(null)
  const id = lieu?.chapitre.id
  useEffect(() => { setOnglet(null); if (lieu) void db().then((b) => b.put('divers', lieu.chapitre.id, `reprise:${lieu.matiere.classe}`)).catch(() => {}) }, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!lieu) return <Introuvable />
  const { matiere: m, module: mo, chapitre: ch } = lieu
  const ici = ressourcesDeChapitre(ch.id)
  const quiz = QUIZ.filter((q) => q.chapitre === ch.id)
  const generales = [...ressourcesDeMatiere(m.id).filter((r) => !r.chapitres.length), ...ressourcesCommunes(m.classe)]
  const onglet = choisi ?? ONGLETS.find((o) => du(ici, o).length)?.id ?? ONGLETS.find((o) => du(generales, o).length)?.id ?? 'cours'
  const actif = ONGLETS.find((o) => o.id === onglet)!
  const liste = du(ici, actif)
  const ailleurs = du(generales, actif)
  const fait = faits?.has(ch.id) ?? false
  const tous = chapitresDe(m); const suivant = tous[tous.findIndex((x) => x.id === ch.id) + 1]
  return <><EnTete titre={ch.titre} sous={`${m.nom}, ${mo.titre}`} retour={{ vers: `/cours/${m.id}`, texte: m.nom }} /><div className="pile-l">
    {ch.themes.length > 0 && <section className="pile"><h2>Au programme</h2><ul className="puces">{ch.themes.map((t) => <li key={t}>{t}</li>)}</ul></section>}
    <section><Onglets nom="Contenus du chapitre" actif={onglet} choisir={setOnglet} onglets={ONGLETS.map((o) => ({ id: o.id, texte: `${o.nom} ${du(ici, o).length + du(generales, o).length + (o.id === 'exercices' ? quiz.length : 0)}` }))}>
      <div className="pile-l">{onglet === 'exercices' && quiz.length > 0 && <ListeQuiz liste={quiz} />}
        {liste.length > 0 && <Contenus key={`${ch.id}${onglet}`} liste={liste} />}
        {!liste.length && !ailleurs.length && !(onglet === 'exercices' && quiz.length) && <Vide action={<Link className="btn" to={`/bibliotheque?classe=${m.classe}&matiere=${m.id}`}>Chercher dans la bibliothèque</Link>}>Rien dans « {actif.nom} » à ce jour, ni pour ce chapitre, ni pour la matière.</Vide>}
        {ailleurs.length > 0 && <section className="pile" aria-labelledby="gen"><h2 id="gen">Pour toute la matière</h2><Contenus key={onglet} liste={ailleurs} titres /></section>}</div>
    </Onglets></section>
    <div className="rangee"><button type="button" className={`btn ${fait ? '' : 'principal'}`} aria-pressed={fait} onClick={() => void marquer(ch.id, !fait)}><Icone nom={fait ? 'check-circle' : 'circle'} plein={fait} />{fait ? 'Chapitre travaillé' : 'Marquer comme travaillé'}</button><Telecharger ressources={ici} />
      {suivant && <Link className="btn discret" to={`/cours/chapitre/${suivant.id}`}>Chapitre suivant<Icone nom="caret-right" /></Link>}</div>
    <div className="lecture"><ChampNote lien={{ chapitre: ch.id }} aide="Visibles par toi seul, sur cet appareil." /></div>
  </div></>
}
const Introuvable = () => <><EnTete titre="Contenu introuvable" retour={{ vers: '/cours', texte: 'Mes cours' }} /><Vide>Ce chapitre ou cette matière n’existe pas, ou a changé d’adresse.</Vide></>

export default function Cours() {
  return <Routes><Route index element={<Matieres />} /><Route path="quiz/:quiz" element={<PageQuiz />} /><Route path=":matiere" element={<UneMatiere />} /><Route path="chapitre/:chapitre" element={<UnChapitre />} /></Routes>
}
