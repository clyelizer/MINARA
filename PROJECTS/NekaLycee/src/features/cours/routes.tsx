import { useEffect, useState } from 'react'
import { Link, Route, Routes, useParams } from 'react-router-dom'
import { chapitre, chapitresDe, classe, epreuvesDeMatiere, matiere, matieresDe, lesQuiz, pluriel, ressourcesCommunes, ressourcesDeChapitre, ressourcesDeMatiere, type Matiere, type Ressource } from '@/data'
import { db } from '@/store/db'
import { marquer, useTravailles } from '@/store/eleve'
import { useClasse } from '@/store/profil'
import { useTelechargements } from '@/store/telechargements'
import { Avis, Chargement, EnTete, Icone, iconeSure, Onglets, Vide } from '@/ui'
import { ChampNote } from '@/ui/Note'
import { CarteRessource } from '@/ui/Ressource'
import { Telecharger } from '@/ui/Telecharger'
import { documentsConnus, documentsDe, GENRES, type DocumentRef } from '@/data/documents'
import { useContenus } from '@/store/contenus'
import { pasRecopie } from '../examens/sujets'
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
  useContenus(c.id)
  const { donnees: faits } = useTravailles()
  const liste = matieresDe(c.id)
  return <><EnTete titre="Mes cours" sous={c.nom} /><div className="pile-l"><VoirClasse />
    {liste.length ? <ul className="lignes">{liste.map((m) => {
      const ch = chapitresDe(m); const n = ch.filter((x) => faits?.has(x.id)).length; const r = ressourcesDeMatiere(m.id); const sujets = r.filter((x) => x.type === 'exam' || x.type === 'assignment').length; const videos = r.filter((x) => x.type === 'video').length; const cours = r.filter((x) => x.type === 'course').length, series = r.filter((x) => x.type === 'exercise').length
      return <li key={m.id} className="ligne"><Link to={`/cours/${m.id}`}><Icone nom={iconeSure(m.icone)} /><span className="txt"><strong>{m.nom}</strong><span>{[ch.length ? pluriel(ch.length, 'chapitre recensé', 'chapitres recensés') : 'Programme en construction', cours && `${cours} cours`, series && pluriel(series, 'série d’exercices', 'séries d’exercices'), sujets && pluriel(sujets, 'sujet'), videos && pluriel(videos, 'vidéo'), !sujets && !videos && !cours && !series && r.length && pluriel(r.length, 'ressource'), n && pluriel(n, 'travaillé')].filter(Boolean).join(', ')}</span></span><Icone nom="caret-right" /></Link></li>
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

/** Nos documents d'abord, en lignes : un seul geste pour lire. Les documents d'autres sites ensuite. */
const ICONES = { course: 'book-open', exercise: 'pencil-simple', exam: 'exam', assignment: 'exam' } as const
function Documents({ liste }: { liste: Ressource[] }) {
  const { donnees: dl } = useTelechargements(), [n, setN] = useState(30)
  return <div className="pile"><ul className="lignes">{liste.slice(0, n).map((r) => { const sujet = r.type === 'exam' || r.type === 'assignment'; return <li key={r.id} className="ligne"><Link to={sujet ? `/examens/${r.id}` : `/bibliotheque/lire/${r.id}`}><Icone nom={ICONES[r.type as keyof typeof ICONES] ?? 'file-text'} /><span className="txt"><strong>{r.titre}</strong><span>{[r.annees, r.corrige === 'oui' ? 'avec corrigé' : r.type !== 'course' && 'corrigé à venir', dl?.some((t) => t.ressource === r.id) && 'disponible sans connexion'].filter(Boolean).join(', ')}</span></span><Icone nom="caret-right" /></Link></li> })}</ul>
    {liste.length > n && <button type="button" className="btn" onClick={() => setN(n + 30)}>Voir la suite, {liste.length - n} de plus</button>}</div>
}
/** Exercices rangés dans ce chapitre, quel que soit le document d'où ils viennent. */
function ExercicesDuChapitre({ liste }: { liste: { d: DocumentRef; id: string; titre: string; corrige: boolean }[] }) {
  const [n, setN] = useState(20)
  return <section className="pile"><h2>Exercices du chapitre</h2><ul className="lignes">{liste.slice(0, n).map((e) => <li key={e.id} className="ligne"><Link to={`/bibliotheque/lire/${e.d.id}#ex-${e.id}`}><Icone nom="pencil-simple" /><span className="txt"><strong>{e.titre}</strong><span>{e.d.titre}{e.corrige ? ', avec corrigé' : ''}</span></span><Icone nom="caret-right" /></Link></li>)}</ul>
    {liste.length > n && <button type="button" className="btn" onClick={() => setN(n + 20)}>Voir la suite, {liste.length - n} de plus</button>}</section>
}
export const exercicesDe = (chapitreId: string) => documentsConnus().filter((d) => d.genre !== 'quiz' && d.genre !== 'lecon').flatMap((d) => d.exercices.filter((e) => e.chapitres.includes(chapitreId)).map((e) => ({ d, id: e.id, titre: e.titre || GENRES[d.genre], corrige: e.corrige })))
const interne = (r: Ressource) => !!r.interne
function Contenus({ liste, vide }: { liste: Ressource[]; vide?: string }) {
  const a = liste.filter(interne), b = liste.filter((r) => !interne(r))
  if (!a.length) return <Cartes liste={b} vide={vide} />
  return <div className="pile-l"><Documents liste={a} />{b.length > 0 && <section className="pile"><h2>Sur d’autres sites</h2><Cartes liste={b} /></section>}</div>
}

function UneMatiere() {
  const id = useParams().matiere
  const m = matiere(id)
  return m ? <DetailMatiere key={m.id} m={m} /> : <Introuvable />
}
function DetailMatiere({ m }: { m: Matiere }) {
  const phase = useContenus(m.classe)
  const mienne = useClasse()
  const { donnees: faits } = useTravailles()
  const { donnees: dl } = useTelechargements()
  const ressources = [...ressourcesDeMatiere(m.id), ...ressourcesCommunes(m.classe)]
  const quiz = lesQuiz().filter((q) => q.matieres.includes(m.id))
  const onglets = ONGLETS.map((o) => { const liste = du(ressources, o); const q = o.id === 'exercices' ? quiz : []; return { ...o, liste, quiz: q, n: liste.length + q.length } }).filter((o) => o.n)
  const [choisi, setOnglet] = useState<string | null>(null)
  const onglet = choisi ?? (m.modules.length ? 'chapitres' : onglets[0]?.id ?? 'chapitres')
  const epreuves = epreuvesDeMatiere(m)
  const parChapitre = new Map<string, number>()
  for (const d of documentsDe(m.classe)) if (d.genre !== 'quiz' && d.genre !== 'lecon') for (const e of d.exercices) for (const x of e.chapitres) parChapitre.set(x, (parChapitre.get(x) ?? 0) + 1)
  const actif = onglets.find((o) => o.id === onglet)
  return <><EnTete titre={m.nom} sous={classe(m.classe)?.nom} retour={{ vers: `/cours${suffixe(m, mienne?.id)}`, texte: 'Mes cours' }} /><div className="pile-l">
    {epreuves.length > 0 && <p>Au bac : {epreuves.map((e) => `${epreuves.length > 1 ? `${e.epreuve.toLowerCase()}, ` : ''}coefficient ${e.coefficient}, ${e.minutes / 60} h`).join(' ; ')}. <Link to={`/examens/regles?classe=${m.classe}`}>Voir toutes les épreuves</Link><br /><span className="petit second">Texte de 2014, à confirmer pour la session en cours.</span></p>}
    {phase === 'injoignable' && <Avis icone="wifi-slash">Les documents n’ont pas pu être chargés. Ils arriveront dès le retour de la connexion.</Avis>}
    <Telecharger ressources={ressources} texte="Télécharger la matière" />
    <Onglets nom="Contenus de la matière" actif={onglet} choisir={setOnglet} onglets={[{ id: 'chapitres', texte: `Chapitres ${chapitresDe(m).length}` }, ...onglets.map((o) => ({ id: o.id as string, texte: `${o.nom} ${o.n}` }))]}>
      {actif ? <div className="pile-l">{actif.quiz.length > 0 && <ListeQuiz liste={actif.quiz} />}<Contenus key={actif.id} liste={actif.liste} /></div> : <div className="pile-l"><Avis icone="warning-circle">{NATURE[m.nature]}</Avis>
        {m.modules.map((mo) => <section key={mo.id} aria-labelledby={mo.id}><h2 id={mo.id} style={{ marginBlockEnd: 12 }}>{mo.titre}</h2>
          <ul className="lignes">{mo.chapitres.map((ch) => {
            const r = ressourcesDeChapitre(ch.id); const hors = r.some((x) => dl?.some((t) => t.ressource === x.id)); const v = r.filter((x) => x.type === 'video').length
            const l = r.filter((x) => interne(x) && x.type === 'course').length, s = parChapitre.get(ch.id) ?? 0, ext = r.filter((x) => !interne(x) && x.type !== 'video').length
            const d = [l && pluriel(l, 'leçon'), s && pluriel(s, 'exercice'), ext && pluriel(ext, 'lien'), v && pluriel(v, 'vidéo'), !l && phase === 'pret' && 'pas encore de cours', faits?.has(ch.id) && 'travaillé', hors && 'sans connexion'].filter(Boolean).join(', ')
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
  const phase = useContenus(lieu?.matiere.classe)
  const id = lieu?.chapitre.id
  useEffect(() => { setOnglet(null); if (lieu) void db().then((b) => b.put('divers', lieu.chapitre.id, `reprise:${lieu.matiere.classe}`)).catch(() => {}) }, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!lieu) return <Introuvable />
  const { matiere: m, module: mo, chapitre: ch } = lieu, exos = exercicesDe(ch.id)
  const ici = ressourcesDeChapitre(ch.id)
  const quiz = lesQuiz().filter((q) => q.chapitres.includes(ch.id))
  const plus = (o: IdOnglet) => (o === 'exercices' ? quiz.length + exos.length : 0)
  const generales = [...ressourcesDeMatiere(m.id).filter((r) => !r.chapitres.length), ...ressourcesCommunes(m.classe)]
  const onglet = choisi ?? ONGLETS.find((o) => du(ici, o).length + plus(o.id))?.id ?? ONGLETS.find((o) => du(generales, o).length)?.id ?? 'cours'
  const actif = ONGLETS.find((o) => o.id === onglet)!
  const liste = du(ici, actif)
  const ailleurs = du(generales, actif)
  const fait = faits?.has(ch.id) ?? false
  const tous = chapitresDe(m); const suivant = tous[tous.findIndex((x) => x.id === ch.id) + 1]
  return <><EnTete titre={ch.titre} sous={`${m.nom}, ${mo.titre}`} retour={{ vers: `/cours/${m.id}`, texte: m.nom }} /><div className="pile-l">
    {ch.themes.length > 0 && <section className="pile"><h2>Au programme</h2><ul className="puces">{ch.themes.map((t) => <li key={t}>{t}</li>)}</ul></section>}
    <section><Onglets nom="Contenus du chapitre" actif={onglet} choisir={setOnglet} onglets={ONGLETS.map((o) => ({ id: o.id, texte: `${o.nom} ${du(ici, o).length + du(generales, o).length + plus(o.id)}` }))}>
      <div className="pile-l">{onglet === 'exercices' && exos.length > 0 && <ExercicesDuChapitre key={ch.id} liste={exos} />}{onglet === 'exercices' && quiz.length > 0 && <ListeQuiz liste={quiz} />}
        {phase === 'charge' && <Chargement n={1} />}{phase !== 'charge' && onglet === 'cours' && !liste.some(interne) && <Vide>Pas encore de cours pour ce chapitre.</Vide>}
        {liste.length > 0 && <Contenus key={`${ch.id}${onglet}`} liste={liste} />}
        {phase !== 'charge' && !liste.length && !ailleurs.length && !plus(onglet) && onglet !== 'cours' && <Vide action={<Link className="btn" to={`/bibliotheque?classe=${m.classe}&matiere=${m.id}`}>Chercher dans la bibliothèque</Link>}>Rien dans « {actif.nom} » à ce jour, ni pour ce chapitre, ni pour la matière.</Vide>}
        {ailleurs.length > 0 && <section className="pile" aria-labelledby="gen"><h2 id="gen">Pour toute la matière</h2><Contenus key={onglet} liste={ailleurs} /></section>}</div>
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
