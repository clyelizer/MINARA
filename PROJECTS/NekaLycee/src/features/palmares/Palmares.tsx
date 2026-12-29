import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { pluriel } from '@/data'
import { useClasse } from '@/store/profil'
import { Avis, EnTete, Icone, Rail, Tiroir, Vide } from '@/ui'
import { filtrer, rechercher, tete, trier, triParDefaut, trisPossibles, type Filtres, type Ligne, type Tete, type Tri } from './calcul'
import { Carte, ChoixSession, Demo, Details, STATUTS, usePalmares, type Contexte, type Portee } from './commun'

const PAR_PAGE = 20
const CLES = ['academie', 'region', 'ville', 'statut', 'serie'] as const
const NOMS: Record<(typeof CLES)[number], string> = { academie: 'Académie', region: 'Région', ville: 'Ville', statut: 'Statut', serie: 'Série' }
const TRIS: Record<Tri, [string, string]> = { taux: ['Taux', 'taux non publiés'], admis: ['Admis', 'effectifs non publiés'], progression: ['Progression', 'pas de session comparable'], alpha: ['Alphabétique', ''] }
const libelle = (k: string, v: string) => (k === 'statut' ? { ...STATUTS, inconnu: 'À vérifier' }[v] ?? v : k === 'serie' ? `Série ${v}` : v)

export default function Palmares() {
  const c = usePalmares()
  const { p, lignes, regler, vue, session } = c
  const profil = useClasse()
  const [ouvert, setOuvert] = useState<string | null>(null)
  const [tiroir, setTiroir] = useState<Ligne | null>(null)
  const [filtrage, setFiltrage] = useState(false)
  const possibles = useMemo(() => trisPossibles(lignes), [lignes])
  const demande = p.get('tri') as Tri | null
  const tri = demande && possibles[demande] ? demande : triParDefaut(lignes)
  const q = p.get('q') ?? ''
  const filtres: Filtres = Object.fromEntries(CLES.flatMap((k) => (p.get(k) ? [[k, p.get(k)!]] : [])))
  const actifs = CLES.filter((k) => filtres[k])
  const cle = JSON.stringify(filtres)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const trouves = useMemo(() => trier(filtrer(rechercher(lignes, q), filtres), tri), [lignes, q, cle, tri])
  const n = Math.max(PAR_PAGE, Number(p.get('n')) || 0)
  const visibles = trouves.slice(0, n)
  const classes = lignes.filter((l) => l.etat === 3).length

  // Le bouton reste sous le doigt quand la carte change de place dans la grille.
  const ancre = useRef<{ slug: string; y: number } | null>(null)
  useLayoutEffect(() => {
    if (!ancre.current) return
    const b = document.querySelector(`.pal-plus[data-slug="${ancre.current.slug}"]`)
    if (b) scrollBy({ top: b.getBoundingClientRect().top - ancre.current.y, behavior: 'instant' })
    ancre.current = null
  }, [ouvert])
  const basculer = (slug: string) => (b: HTMLButtonElement) => { ancre.current = { slug, y: b.getBoundingClientRect().top }; setOuvert(ouvert === slug ? null : slug) }

  const cible = useRef<string | null>(null)
  useEffect(() => {
    if (!cible.current) return
    document.querySelector<HTMLElement>(`.pal-plus[data-slug="${cible.current}"]`)?.focus()
    cible.current = null
  }, [n])
  const suite = () => { cible.current = trouves[n]?.lycee.slug ?? null; regler({ n: String(n + PAR_PAGE) }) }

  return <>
    <EnTete titre="Palmarès des lycées" sous={`Mali, baccalauréat, session ${session}`}><ChoixSession c={c} /></EnTete>
    <Demo c={c} />
    <div className="pal">
      <Avis>{vue === 'classement' ? `Classement : ${pluriel(classes, 'lycée classé', 'lycées classés')} sur ${lignes.length}. Les autres n’ont pas assez de données vérifiées et restent consultables sans rang.`
        : vue === 'effectifs' ? 'Effectifs : le nombre d’admis est connu, pas le nombre de candidats. Aucun taux ni rang n’est donc affiché.'
          : `Annuaire : les résultats ${session} par lycée n’ont pas été publiés. L’annuaire reste consultable.`} <Link to={c.lien('/comprendre')}>Comment lire ce palmarès</Link></Avis>
      <Rails c={c} serie={profil?.niveau === 'TERM' ? profil.code : undefined} academie={filtres.academie} ouvrir={setTiroir} />
      <section aria-labelledby="tous"><h2 id="tous">Tous les lycées</h2>
        <div className="pal-outils">
          <label className="rech"><Icone nom="magnifying-glass" /><span className="sr">Rechercher un lycée ou une ville</span><input type="search" placeholder="Nom du lycée ou ville" defaultValue={q} key={p.get('raz') ?? ''} onChange={(e) => { setOuvert(null); regler({ q: e.target.value, n: null }) }} /></label>
          <button type="button" className="btn" aria-haspopup="dialog" onClick={() => setFiltrage(true)}><Icone nom="funnel-simple" />{actifs.length ? `Filtrer (${actifs.length})` : 'Filtrer'}</button>
          <label className="rangee pal-tri"><span className="sr">Trier par</span><select className="saisie" value={tri} onChange={(e) => regler({ tri: e.target.value, n: null })}>
            {(Object.keys(TRIS) as Tri[]).map((t) => <option key={t} value={t} disabled={!possibles[t]}>{possibles[t] ? `Tri : ${TRIS[t][0].toLowerCase()}` : `${TRIS[t][0]} (${TRIS[t][1]})`}</option>)}</select></label>
        </div>
        {actifs.length > 0 && <ul className="pal-pastilles">{actifs.map((k) => <li key={k}><button type="button" className="btn" aria-label={`Retirer le filtre ${libelle(k, filtres[k]!)}`} onClick={() => regler({ [k]: null, n: null })}>{libelle(k, filtres[k]!)}<Icone nom="x" /></button></li>)}</ul>}
        <p className="pal-total" role="status">{trouves.length ? `${pluriel(visibles.length, 'lycée affiché', 'lycées affichés')} sur ${trouves.length}` : 'Aucun lycée trouvé'}</p>
        {trouves.length ? <ul className="pal-liste">{visibles.map((l) => <Carte key={l.lycee.slug} l={l} c={c} ouverte={ouvert === l.lycee.slug} basculer={basculer(l.lycee.slug)} />)}</ul>
          : <Vide action={<button type="button" className="btn" onClick={() => regler({ q: null, n: null, ...Object.fromEntries(CLES.map((k) => [k, null])), raz: String(Date.now()) })}>Effacer {q ? 'la recherche et les filtres' : 'les filtres'}</button>}>{q ? `Aucun lycée ne correspond à « ${q} »${actifs.length ? ' avec ces filtres' : ''}.` : 'Aucun lycée ne correspond à ces filtres.'}</Vide>}
        {trouves.length > n && <div className="pal-suite"><button type="button" className="btn" onClick={suite}>Afficher {pluriel(Math.min(PAR_PAGE, trouves.length - n), 'lycée')} de plus</button></div>}
      </section>
    </div>
    <Tiroir ouvert={!!tiroir} fermer={() => setTiroir(null)} titre={tiroir?.lycee.nom ?? ''}>{tiroir && <Details l={tiroir} c={c} />}</Tiroir>
    <TiroirFiltres ouvert={filtrage} fermer={() => setFiltrage(false)} lignes={lignes} q={q} filtres={filtres} appliquer={(f) => { setOuvert(null); regler({ ...Object.fromEntries(CLES.map((k) => [k, f[k]])), n: null }); setFiltrage(false) }} />
  </>
}

function Rails({ c, serie, academie, ouvrir }: { c: Contexte; serie?: string; academie?: string; ouvrir: (l: Ligne) => void }) {
  const { lignes, vue, lien } = c
  const rails = useMemo(() => {
    const series = [...new Set([serie, 'TSExp', 'TSE', 'TSEco', 'TSS', 'TLL', 'TAL'].filter((s): s is string => !!s))]
    const meilleure = series.map((s) => [s, tete(lignes, { serie: s })] as const).find(([, t]) => t.length)
    const noms = academie ? [academie] : [...new Set(lignes.map((l) => l.lycee.academie))].sort()
    const aca = noms.map((a) => [a, tete(lignes, { academie: a })] as const).find(([, t]) => t.length)
    return { national: tete(lignes), meilleure, aca, admis: trier(lignes.filter((l) => l.etat === 2), 'admis') }
  }, [lignes, serie, academie])
  const cartes = (t: Tete[], nom: string, tout: Record<string, string>) => [
    ...t.slice(0, 10).map((x) => <Carte key={x.ligne.lycee.slug} dansRail l={x.ligne} c={c} portee={{ nom, rang: x.rang, taux: x.taux, admis: x.admis, candidats: x.candidats } satisfies Portee} basculer={() => ouvrir(x.ligne)} />),
    t.length > 10 && <li key="tout" className="pal-tout"><Link className="btn" to={lien('', tout)}>Voir tout</Link></li>,
  ]
  if (vue === 'effectifs') return rails.admis.length > 0 && <Rail titre="Lycées comptant le plus d’admis" sous="Un grand lycée présente plus de candidats : ce nombre ne mesure pas la réussite." quoi="Lycées">{rails.admis.slice(0, 10).map((l) => <Carte key={l.lycee.slug} dansRail l={l} c={c} basculer={() => ouvrir(l)} />)}</Rail>
  return <>
    {rails.national.length > 0 && <Rail titre="Top national" sous="Taux de réussite, au moins 30 candidats" quoi="Lycées">{cartes(rails.national, 'national', { tri: 'taux' })}</Rail>}
    {rails.meilleure && <Rail titre={`Meilleurs en ${rails.meilleure[0]}`} sous="Même calcul, limité à une série" quoi="Lycées">{cartes(rails.meilleure[1], rails.meilleure[0], { serie: rails.meilleure[0] })}</Rail>}
    {rails.aca && <Rail titre={rails.aca[0]} sous="Même calcul, limité à une académie" quoi="Lycées">{cartes(rails.aca[1], 'académie', { academie: rails.aca[0] })}</Rail>}
  </>
}

function TiroirFiltres({ ouvert, fermer, lignes, q, filtres, appliquer }: { ouvert: boolean; fermer: () => void; lignes: Ligne[]; q: string; filtres: Filtres; appliquer: (f: Filtres) => void }) {
  const [f, setF] = useState<Filtres>(filtres)
  // Rien n'est appliqué avant validation : le brouillon repart des filtres actifs à chaque ouverture.
  useEffect(() => { if (ouvert) setF(filtres) }, [ouvert]) // eslint-disable-line react-hooks/exhaustive-deps
  const total = filtrer(rechercher(lignes, q), f).length
  const uniques = (v: (string | undefined)[]) => [...new Set(v.filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, 'fr', { numeric: true }))
  const options = useMemo(() => ({
    academie: uniques(lignes.map((l) => l.lycee.academie)), region: uniques(lignes.map((l) => l.lycee.region)), ville: uniques(lignes.map((l) => l.lycee.commune)),
    statut: uniques(lignes.map((l) => l.lycee.statut ?? 'inconnu')), serie: uniques(lignes.flatMap((l) => l.series.map((s) => s.code))),
  }), [lignes])
  return <Tiroir ouvert={ouvert} fermer={fermer} titre="Filtrer les lycées" pied={<><button type="button" className="btn" onClick={() => setF({})}>Tout effacer</button><button type="button" className="btn principal" disabled={!total} onClick={() => appliquer(f)}>{total ? `Voir ${pluriel(total, 'lycée')}` : 'Aucun lycée'}</button></>}>
    <div className="pal-filtres">{CLES.map((k) => <label key={k} className="champ"><span>{NOMS[k]}</span>
      <select className="saisie" value={f[k] ?? ''} disabled={!options[k].length} onChange={(e) => setF({ ...f, [k]: e.target.value || undefined })}><option value="">{options[k].length ? (k === 'serie' ? 'Toutes' : 'Tout') : 'Non disponible'}</option>{options[k].map((o) => <option key={o} value={o}>{k === 'serie' ? o : libelle(k, o)}</option>)}</select></label>)}</div>
  </Tiroir>
}
