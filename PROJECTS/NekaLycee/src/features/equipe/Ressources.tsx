import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { CLASSES, SOURCES, TYPES, chapitre, classe, matiere, matieresDe, type SourceClasse, type TypeRessource } from '@/data'
import { nouvelId } from '@/store/db'
import { Avis, Etiquette, Icone, Vide } from '@/ui'
import { Champ, ETATS, LienExterne, Page, TiroirMotif, dateHeure, nomDe, tonEtat, useOperation, type Contexte } from './commun'
import { ACTIONS, DROITS, actionsPossibles, erreursSaisie, peutCreer, type Action, type Droits, type RessourceEquipe, type Saisie } from './regles'
import { SERVEUR } from '@/store/serveur'
import { agirSur, enregistrer } from './store'

const LISTE = { vers: '/equipe/ressources', texte: 'Ressources' }
export const Lignes = ({ l, etat }: { l: RessourceEquipe[]; etat: Contexte['etat'] }) => (
  <ul className="lignes">{l.map((r) => <li key={r.id} className="ligne"><Link to={`/equipe/ressources/${r.id}`}><span className="txt"><strong>{r.titre}</strong><span>{TYPES[r.type]}, {classe(r.classe)?.court}, {matiere(r.matiere)?.nom}. {nomDe(etat, r.auteur)}</span></span><Etiquette ton={tonEtat(r.etat)}>{ETATS[r.etat]}</Etiquette><Icone nom="caret-right" /></Link></li>)}</ul>
)
export const Liste = () => (
  <Page titre="Ressources" sous="Du brouillon à la publication" action={({ moi }) => peutCreer(moi) && <Link className="btn principal" to="/equipe/ressources/nouvelle"><Icone nom="plus" />Créer un brouillon</Link>}>
    {({ etat, moi }) => etat.ressources.length ? <Lignes etat={etat} l={[...etat.ressources].reverse()} /> : <Vide>{peutCreer(moi) ? 'Aucune ressource pour l’instant. Créez un premier brouillon.' : 'Aucune ressource pour l’instant. Ce compte n’a pas la permission d’en créer.'}</Vide>}
  </Page>
)

export function FileRelecture() {
  return <Page titre="File de relecture" sous="Contenu, puis droits, puis publication">{({ etat, moi }) => {
    const l = etat.ressources.filter((r) => ['submitted', 'review_pedagogy', 'review_rights', 'approved'].includes(r.etat))
    const pour = l.filter((r) => actionsPossibles(etat, moi.id, r.id).length), autres = l.filter((r) => !pour.includes(r))
    return l.length === 0 ? <Vide>Aucune ressource en attente.</Vide> : <div className="pile-l">
      <section className="pile"><h2>À traiter avec ce compte</h2>{pour.length ? <Lignes etat={etat} l={pour} /> : <p className="second">Rien à traiter avec ce compte.</p>}</section>
      {autres.length > 0 && <section className="pile"><h2>En attente d’une autre personne</h2><Lignes etat={etat} l={autres} /></section>}
    </div>
  }}</Page>
}

const VIDE: Saisie = { titre: '', type: 'course', classe: '', matiere: '', sourceTitre: '', organisme: '', sourceClasse: 'community', url: '', diffusion: 'lien', droits: 'link_only', preuve: '' }
export function Edition() {
  const { id } = useParams()
  return <Page titre={id ? 'Modifier la ressource' : 'Nouveau brouillon'} retour={id ? { vers: `/equipe/ressources/${id}`, texte: 'Ressource' } : LISTE}>{({ etat, moi }) => {
    const r = etat.ressources.find((x) => x.id === id)
    if (id && !r) return <Vide>Cette ressource n’existe pas.</Vide>
    if (!peutCreer(moi, r?.type) || (r && (r.auteur !== moi.id || (r.etat !== 'draft' && r.etat !== 'rejected')))) return <Vide>{r ? 'Seul l’auteur modifie sa ressource, avant l’envoi ou après une demande de correction.' : 'Ce compte n’a pas la permission de créer. L’administrateur peut la donner dans « Comptes et permissions ».'}</Vide>
    return <Formulaire key={moi.id} moi={moi.id} r={r} types={(Object.keys(TYPES) as TypeRessource[]).filter((t) => peutCreer(moi, t))} />
  }}</Page>
}
function Formulaire({ moi, r, types }: { moi: string; r?: RessourceEquipe; types: TypeRessource[] }) {
  const [s, set] = useState<Saisie>(r ?? { ...VIDE, type: types.includes('course') ? 'course' : types[0] })
  const [tente, setTente] = useState(false)
  const { lancer, occupe, retour } = useOperation()
  const aller = useNavigate()
  const err = tente ? erreursSaisie(s) : {}
  const m = matiere(s.matiere)
  const maj = (x: Partial<Saisie>) => set((a) => ({ ...a, ...x }))
  const texte = (k: 'titre' | 'sourceTitre' | 'organisme' | 'url' | 'preuve', p?: { type?: string; placeholder?: string }) => <input className="saisie" {...p} value={s[k]} aria-invalid={!!err[k]} onChange={(e) => maj({ [k]: e.target.value })} />
  const envoyer = async (f: HTMLFormElement) => {
    setTente(true)
    if (Object.keys(erreursSaisie(s)).length) { requestAnimationFrame(() => f.querySelector<HTMLElement>('[aria-invalid=true]')?.focus()); return }
    const id = r?.id ?? nouvelId()
    if (await lancer(() => enregistrer(moi, id, s, !r))) aller(`/equipe/ressources/${id}`, { replace: true })
  }
  return (
    <form className="eq-form" noValidate onSubmit={(e) => { e.preventDefault(); void envoyer(e.currentTarget) }}>
      <Champ nom="Titre" erreur={err.titre}>{texte('titre')}</Champ>
      <div className="grille-2">
        <Champ nom="Type"><select className="saisie" value={s.type} onChange={(e) => maj({ type: e.target.value as TypeRessource })}>{types.map((k) => <option key={k} value={k}>{TYPES[k]}</option>)}</select></Champ>
        <Champ nom="Classe" erreur={err.classe}><select className="saisie" value={s.classe} aria-invalid={!!err.classe} onChange={(e) => maj({ classe: e.target.value, matiere: '', chapitre: undefined })}><option value="">Choisir</option>{CLASSES.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select></Champ>
        <Champ nom="Matière" erreur={err.matiere} aide={s.classe && !matieresDe(s.classe).length ? 'Aucune matière recensée pour cette classe.' : undefined}><select className="saisie" value={s.matiere} disabled={!s.classe} aria-invalid={!!err.matiere} onChange={(e) => maj({ matiere: e.target.value, chapitre: undefined })}><option value="">Choisir</option>{matieresDe(s.classe).map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}</select></Champ>
        <Champ nom="Chapitre, facultatif" aide={m && !m.modules.length ? 'Aucun chapitre recensé pour cette matière.' : undefined}><select className="saisie" value={s.chapitre ?? ''} disabled={!m?.modules.length} onChange={(e) => maj({ chapitre: e.target.value || undefined })}><option value="">Toute la matière</option>{m?.modules.map((mo) => <optgroup key={mo.id} label={mo.titre}>{mo.chapitres.map((c) => <option key={c.id} value={c.id}>{c.titre}</option>)}</optgroup>)}</select></Champ>
      </div>
      <h2>Source</h2>
      <Champ nom="Document ou page d’origine" erreur={err.sourceTitre}>{texte('sourceTitre')}</Champ>
      <Champ nom="Auteur ou organisme" erreur={err.organisme}>{texte('organisme')}</Champ>
      <Champ nom="Adresse web" erreur={err.url}>{texte('url', { type: 'url', placeholder: 'https://' })}</Champ>
      <Champ nom="Classe de source" aide="Une copie sur un autre site n’est pas une source officielle."><select className="saisie" value={s.sourceClasse} onChange={(e) => maj({ sourceClasse: e.target.value as SourceClasse })}>{Object.entries(SOURCES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></Champ>
      <h2>Droits</h2>
      <Champ nom="Diffusion" aide={s.diffusion === 'fichier' ? 'Le dépôt du fichier viendra avec le serveur : cet essai enregistre seulement la fiche.' : undefined}><select className="saisie" value={s.diffusion} onChange={(e) => maj({ diffusion: e.target.value as Saisie['diffusion'] })}><option value="lien">Lien vers le site d’origine</option><option value="fichier" disabled={SERVEUR}>Fichier hébergé par NekaLycee</option></select></Champ>
      <Champ nom="Statut des droits" erreur={err.droits}><select className="saisie" value={s.droits} aria-invalid={!!err.droits} onChange={(e) => maj({ droits: e.target.value as Droits })}>{Object.entries(DROITS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></Champ>
      <Champ nom={s.diffusion === 'fichier' ? 'Preuve du droit' : 'Preuve du droit, facultative'} erreur={err.preuve}>{texte('preuve')}</Champ>
      {retour}
      <div className="rangee"><button className="btn principal" disabled={occupe}>Enregistrer le brouillon</button></div>
    </form>
  )
}

export function Fiche() {
  const { id = '' } = useParams()
  const [demande, setDemande] = useState<'refuser' | 'retirer' | null>(null)
  const { lancer, occupe, retour } = useOperation()
  return <Page titre="Ressource" retour={LISTE}>{({ etat, moi }) => {
    const r = etat.ressources.find((x) => x.id === id)
    if (!r) return <Vide>Cette ressource n’existe pas.</Vide>
    const possibles = actionsPossibles(etat, moi.id, id)
    const faire = (a: Action, motif?: string) => lancer(() => agirSur(moi.id, id, a, motif))
    const positives = possibles.filter((a) => a !== 'refuser' && a !== 'retirer')
    const enCorrection = r.auteur === moi.id && (r.etat === 'draft' || r.etat === 'rejected') && peutCreer(moi, r.type)
    const refus = r.etat === 'rejected' ? r.relectures.findLast((x) => x.avis === 'refuse') : undefined
    const lu = (g: 'contenu' | 'droits') => r.relectures.find((x) => x.genre === g && x.avis === 'approuve')
    const etapes: [boolean, string][] = [
      [r.etat !== 'draft' && r.etat !== 'rejected', 'Envoyée par son auteur'],
      [!!lu('contenu'), lu('contenu') ? `Contenu approuvé par ${nomDe(etat, lu('contenu')!.par)}, ${dateHeure(lu('contenu')!.le)}` : 'Relecture du contenu'],
      [!!lu('droits'), lu('droits') ? `Droits approuvés par ${nomDe(etat, lu('droits')!.par)}, ${dateHeure(lu('droits')!.le)}` : 'Relecture des droits'],
      [!!r.publiePar, r.publiePar ? `Publiée par ${nomDe(etat, r.publiePar)}` : 'Publication'],
    ]
    return <div className="pile-l lecture">
      <section className="pile"><div className="rangee"><Etiquette ton={tonEtat(r.etat)}>{ETATS[r.etat]}</Etiquette></div><h2>{r.titre}</h2>
        {refus && <Avis ton="at" icone="warning-circle">Correction demandée par {nomDe(etat, refus.par)} : {refus.motif}</Avis>}
        {r.retrait && <Avis ton="at" icone="warning-circle">Retirée : {r.retrait}</Avis>}
        {r.etat === 'published' && <Avis icone="check-circle">{SERVEUR ? 'Publiée : elle est visible dans la bibliothèque des élèves de cette classe.' : 'Publiée dans cette démonstration. La bibliothèque des élèves ne change pas.'}</Avis>}
      </section>
      <dl className="eq-infos">
        <dt>Type</dt><dd>{TYPES[r.type]}</dd><dt>Place</dt><dd>{classe(r.classe)?.nom}, {matiere(r.matiere)?.nom}{r.chapitre && `, ${chapitre(r.chapitre)?.chapitre.titre}`}</dd>
        <dt>Auteur de la fiche</dt><dd>{nomDe(etat, r.auteur)}</dd><dt>Source</dt><dd>{r.sourceTitre}, {r.organisme}. {SOURCES[r.sourceClasse]}</dd>
        <dt>Site</dt><dd><LienExterne url={r.url} /></dd><dt>Droits</dt><dd>{DROITS[r.droits]}, {r.diffusion === 'lien' ? 'lien externe' : 'fichier hébergé'}{r.preuve && `. Preuve : ${r.preuve}`}</dd>
      </dl>
      <section className="pile"><h2>Étapes</h2><ol className="eq-etapes">{etapes.map(([ok, t], i) => <li key={i} className={ok ? 'fait' : ''}><Icone nom={ok ? 'check-circle' : 'circle'} /><span>{t}<span className="sr">{ok ? ', fait' : ', à faire'}</span></span></li>)}</ol></section>
      <section className="pile" aria-label="Actions">
        {retour}
        {(possibles.length > 0 || enCorrection) ? <div className="rangee">
          {positives.map((a) => <button key={a} type="button" className="btn principal" disabled={occupe} onClick={() => void faire(a)}>{ACTIONS[a]}</button>)}
          {enCorrection && <Link className="btn" to={`/equipe/ressources/${id}/modifier`}><Icone nom="pencil-simple" />Modifier</Link>}
          {(['refuser', 'retirer'] as const).filter((a) => possibles.includes(a)).map((a) => <button key={a} type="button" className="btn danger" disabled={occupe} onClick={() => setDemande(a)}>{ACTIONS[a]}</button>)}
        </div> : r.etat !== 'withdrawn' && r.etat !== 'published' && <Avis>{r.auteur === moi.id ? 'La suite revient à une autre personne : l’auteur ne relit pas et ne publie pas sa ressource.' : 'Ce compte n’a rien à faire à cette étape.'}</Avis>}
      </section>
      <TiroirMotif ouvert={!!demande} fermer={() => setDemande(null)} titre={demande === 'retirer' ? 'Retirer la ressource' : 'Demander une correction'} bouton={demande === 'retirer' ? 'Retirer' : 'Envoyer la demande'} aide="L’auteur verra ce texte." valider={(m) => faire(demande!, m)} />
    </div>
  }}</Page>
}
