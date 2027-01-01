import { Link } from 'react-router-dom'
import { chapitre, chapitresDe, matiere, matieresDe, lesQuiz, pluriel, ressourcesDeClasse } from '@/data'
import { useLecture, db } from '@/store/db'
import { useTravailles } from '@/store/eleve'
import { useContenus } from '@/store/contenus'
import { useClasse } from '@/store/profil'
import { debutDuJour, useSuivis } from '@/store/quiz'
import { Avis, EnTete, Icone, iconeSure } from '@/ui'

export function Accueil() {
  const c = useClasse()!
  useContenus(c.id)
  const { donnees: faits } = useTravailles()
  const { donnees: dernier } = useLecture('divers', async () => (await (await db()).get('divers', `reprise:${c.id}`)) as string | undefined, [c.id])
  const { donnees: suivis } = useSuivis()
  const aRevoir = lesQuiz().filter((q) => q.matieres.some((m) => matiere(m)?.classe === c.id) && (suivis?.get(q.id)?.prochaine ?? Infinity) <= debutDuJour(Date.now()))
  const matieres = matieresDe(c.id)
  const reprise = chapitre(dernier)
  const videos = ressourcesDeClasse(c.id).filter((r) => r.type === 'video').length
  const bac = ressourcesDeClasse(c.id).filter((r) => r.type === 'exam')
  return (
    <div className="pile-l">
      <EnTete titre={c.nom} sous={<Link to="/classe">Changer de classe</Link>} />
      {reprise && <section className="a-marge" aria-labelledby="rep"><div className="marge">reprendre</div><div className="corps">
        <h2 id="rep">{reprise.chapitre.titre}</h2><p className="second">{reprise.matiere.nom}, {reprise.module.titre}</p>
        <div><Link className="btn principal" to={`/cours/chapitre/${reprise.chapitre.id}`}>Continuer</Link></div></div></section>}
      {aRevoir.length > 0 && <section className="pile" aria-labelledby="rev"><h2 id="rev">À réviser aujourd’hui</h2>
        <ul className="lignes">{aRevoir.slice(0, 4).map((q) => <li key={q.id} className="ligne"><Link to={`/cours/quiz/${q.id}`}><Icone nom="exam" /><span className="txt"><strong>{q.titre}</strong><span>{matiere(q.matieres.find((m) => m.startsWith(c.id)))?.nom}, {pluriel(q.questions, 'question')}</span></span><Icone nom="caret-right" /></Link></li>)}</ul>
        {aRevoir.length > 4 && <p className="petit second">Et {aRevoir.length - 4} de plus ensuite.</p>}</section>}
      <section aria-labelledby="mat"><div className="tete-ligne" style={{ marginBlockEnd: 12 }}><h2 id="mat">Mes matières</h2>{matieres.length > 0 && <Link to="/cours">Tout voir</Link>}</div>
        {matieres.length ? <ul className="lignes">{matieres.slice(0, 5).map((m) => {
          const ch = chapitresDe(m); const n = ch.filter((x) => faits?.has(x.id)).length
          return <li key={m.id} className="ligne"><Link to={`/cours/${m.id}`}><Icone nom={iconeSure(m.icone)} /><span className="txt"><strong>{m.nom}</strong><span>{ch.length ? `${pluriel(ch.length, 'chapitre recensé', 'chapitres recensés')}${n ? `, ${pluriel(n, 'travaillé')}` : ''}` : 'Programme en construction'}</span></span><Icone nom="caret-right" /></Link></li>
        })}</ul> : <Avis>Les matières de {c.nom} ne sont pas encore recensées. La bibliothèque propose déjà des sites utiles.</Avis>}
      </section>
      <section className="pile" aria-labelledby="ent"><h2 id="ent">S’entraîner</h2>
        <ul className="lignes">
          <li className="ligne"><Link to="/examens"><Icone nom="exam" /><span className="txt"><strong>{c.niveau === 'TERM' ? 'Sujets et simulateur' : 'Devoirs et compositions'}</strong><span>{c.niveau === 'TERM' && bac.length ? `${pluriel(bac.length, 'sujet')} du bac, et l’entraînement chronométré` : 'S’exercer avec ou sans chronomètre'}</span></span><Icone nom="caret-right" /></Link></li>
          {videos > 0 && <li className="ligne"><Link to="/bibliotheque?type=video"><Icone nom="play" /><span className="txt"><strong>Vidéos</strong><span>{pluriel(videos, 'lien')} vers YouTube, pour {c.court}</span></span><Icone nom="caret-right" /></Link></li>}
          <li className="ligne"><Link to="/bibliotheque"><Icone nom="books" /><span className="txt"><strong>Bibliothèque</strong><span>Cours, programmes et sites pour ta classe</span></span><Icone nom="caret-right" /></Link></li>
          <li className="ligne"><Link to="/palmares"><Icone nom="ranking" /><span className="txt"><strong>Palmarès des lycées</strong><span>Trouver un lycée, comparer</span></span><Icone nom="caret-right" /></Link></li>
        </ul></section>
    </div>
  )
}
