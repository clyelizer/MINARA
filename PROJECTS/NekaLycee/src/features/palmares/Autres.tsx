import { client, ok } from '@/store/compte'
import { SERVEUR } from '@/store/serveur'
import { useRef, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { change, db, useLecture } from '@/store/db'
import { Avis, EnTete, Icone } from '@/ui'
import { SEUIL_MASQUE, SEUIL_RAIL, SEUIL_RANG } from './calcul'
import { Demo, usePalmares } from './commun'
import { Introuvable } from './Fiche'

export function Comprendre() {
  const c = usePalmares()
  return <><EnTete titre="Comment lire ce palmarès" retour={{ vers: c.lien(''), texte: 'Palmarès' }} /><Demo c={c} />
    <div className="pal-prose">
      <section><h2>Trois situations possibles</h2><ul>
        <li><strong>Annuaire :</strong> le lycée est connu, aucun résultat n’est confirmé. Aucun chiffre n’est affiché.</li>
        <li><strong>Effectifs :</strong> le nombre d’admis est confirmé, pas le nombre de candidats. Il n’y a ni taux ni rang.</li>
        <li><strong>Classement :</strong> admis et candidats présents viennent d’une source officielle confirmée. Le taux et le rang s’affichent.</li></ul></section>
      <section><h2>Le taux</h2><p>C’est le nombre d’admis divisé par le nombre de candidats présents. Un taux publié officiellement passe avant un taux calculé. Les candidats libres ne sont comptés dans aucun lycée.</p></section>
      <section><h2>Le taux national, pour comparer</h2><p>Ces chiffres sont réels, contrairement aux lycées de démonstration. Ils portent sur tout le pays.</p><ul>
        <li>2020 : 21,6 %</li><li>2021 : 38,7 %</li><li>2022 : 20,4 %</li><li>2023 : 25,7 %</li><li>2024 : 27,2 %</li></ul>
        <p>Source officielle : <a href="https://www.instat-mali.org/storage/355/machif24_pub.pdf" target="_blank" rel="noopener noreferrer">INSTAT, Mali en chiffres 2024, tableau 18</a>. Pour 2025 et 2026, seule la presse a donné un taux : 27,48 % et 34,23 %.</p></section>
      <section><h2>Le rang</h2><ul>
        <li>Il faut au moins {SEUIL_RANG} candidats présents et une source officielle confirmée.</li>
        <li>Deux lycées à égalité ont le même rang, et le rang suivant est sauté : 1, 2, 2, 4.</li>
        <li>Un classement n’apparaît que si {SEUIL_RAIL} lycées au moins peuvent y figurer.</li>
        <li>Un chiffre de presse ou déclaré par un lycée est montré « hors rang ».</li></ul></section>
      <section><h2>Ce que le nombre d’admis ne dit pas</h2><p>Un grand lycée présente plus de candidats. Son nombre d’admis est donc plus élevé, sans que ses élèves réussissent forcément mieux.</p></section>
      <section><h2>L’évolution</h2><p>Elle compare deux sessions qui se suivent, avec le même type de source. Elle s’exprime en points : passer de 40 % à 45 %, c’est gagner 5 points.</p></section>
      <section><h2>Les séries masquées</h2><p>Une série de moins de {SEUIL_MASQUE} candidats est masquée, car elle révélerait le résultat d’une personne. Une seconde série peut l’être aussi, pour qu’on ne puisse pas retrouver la première par soustraction.</p></section>
      <section><h2>Les distinctions</h2><ul><li><strong>Top 10 national :</strong> rang 1 à 10.</li><li><strong>Meilleure progression :</strong> plus forte hausse en points, une par académie.</li><li><strong>Pôle scientifique :</strong> dans les 10 % de tête sur TSE et TSExp réunies.</li></ul><p>Elles sont attribuées par ces règles, jamais à la main.</p></section>
      <section><h2>Une erreur ?</h2><p>Ouvre la fiche du lycée, puis « Signaler une erreur ». Si l’erreur est plausible, le rang est suspendu pendant l’examen.</p></section>
    </div></>
}

const OBJETS = ['Résultat ou effectif inexact', 'Nom, statut ou lieu inexact', 'Résultat attribué au mauvais lycée', 'Autre erreur']
const ETATS = { received: 'Reçu', under_review: 'En cours d’examen', accepted: 'Accepté', rejected: 'Refusé' }
const nouvelleReference = () => `SIG-${new Date().getFullYear()}-${Array.from(crypto.getRandomValues(new Uint8Array(6)), (o) => '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'[o % 32]).join('')}`
type Champ = 'message' | 'nom' | 'fonction' | 'contact'

export function Signaler() {
  const c = usePalmares()
  const { slug } = useParams()
  const l = c.lignes.find((x) => x.lycee.slug === slug)
  const [fautes, setFautes] = useState<Partial<Record<Champ, string>>>({})
  const [reference, setReference] = useState<string | null>(null)
  const [echec, setEchec] = useState(false)
  const occupe = useRef(false)
  const dossiers = useLecture('signalements', async () => (await (await db()).getAll('signalements')).filter((s) => s.lycee === slug).sort((a, b) => b.le - a.le), [slug])
  if (!l) return <Introuvable c={c} />
  const envoyer = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    const v = (k: string) => String(new FormData(form).get(k) ?? '').trim()
    const f: typeof fautes = {}
    if (v('message').length < 20) f.message = 'Décrivez l’erreur en 20 caractères au moins.'
    if (!v('nom')) f.nom = 'Indiquez votre nom.'
    if (!v('fonction')) f.fonction = 'Indiquez votre fonction ou votre lien avec le lycée.'
    if (!/^\S+@\S+\.\S+$/.test(v('contact')) && v('contact').replace(/\D/g, '').length < 8) f.contact = 'Indiquez une adresse e-mail ou un numéro de téléphone.'
    setFautes(f)
    const premier = Object.keys(f)[0]
    if (premier) { form.querySelector<HTMLElement>(`[name=${premier}]`)?.focus(); return }
    if (occupe.current) return
    occupe.current = true
    try {
      const saisi = { lycee: l.lycee.slug, objet: v('objet'), message: v('message'), nom: v('nom'), fonction: v('fonction'), contact: v('contact') }
      const ref = SERVEUR ? await (async () => ok((await client()).rpc('submit_claim', { p: { ...saisi, lycee: l.lycee.nom } })) as Promise<string>)() : nouvelleReference()
      await (await db()).add('signalements', { reference: ref, ...saisi, etat: 'received', le: Date.now() })
      change('signalements'); setEchec(false); setReference(ref); scrollTo(0, 0)
    } catch { setEchec(true) } finally { occupe.current = false }
  }
  const champ = (k: Champ, titre: string, aide?: string) => {
    const attr = { name: k, className: 'saisie', 'aria-invalid': !!fautes[k], 'aria-describedby': fautes[k] ? `f-${k}` : undefined, maxLength: k === 'message' ? 4000 : 120 }
    return <label className="champ"><span>{titre}</span>{aide && <small>{aide}</small>}{k === 'message' ? <textarea {...attr} /> : <input {...attr} />}{fautes[k] && <span className="faute" id={`f-${k}`}>{fautes[k]}</span>}</label>
  }
  return <><EnTete titre="Signaler une erreur" sous={l.lycee.nom} retour={{ vers: c.lien(`/lycee/${l.lycee.slug}`), texte: 'Fiche du lycée' }} /><Demo c={c} />
    {reference ? <div className="pal" role="status"><Avis icone="check-circle">Dossier enregistré sous la référence <strong>{reference}</strong>.</Avis><p className="lecture">{SERVEUR ? 'L’équipe l’a reçu. Gardez cette référence.' : 'C’est une démonstration : votre signalement est resté sur cet appareil. Il n’a été envoyé à personne.'}</p><div className="rangee"><Link className="btn principal" to={c.lien(`/lycee/${l.lycee.slug}`)}>Revenir à la fiche</Link><button type="button" className="btn" onClick={() => setReference(null)}>Faire un autre signalement</button></div></div>
      : <form className="pal-form" noValidate onSubmit={envoyer}>
        <Avis>{SERVEUR ? 'Votre signalement est envoyé à l’équipe. Votre nom et votre contact ne sont pas publiés.' : 'C’est une démonstration : ce formulaire enregistre votre signalement sur cet appareil et ne l’envoie à personne.'}</Avis>
        <label className="champ"><span>Erreur constatée</span><select className="saisie" name="objet">{OBJETS.map((o) => <option key={o}>{o}</option>)}</select></label>
        {champ('message', 'Description', 'Précisez le chiffre concerné et la valeur attendue.')}{champ('nom', 'Votre nom')}{champ('fonction', 'Votre fonction', 'Par exemple : proviseur, enseignant, parent, élève.')}{champ('contact', 'E-mail ou téléphone')}
        {echec && <Avis ton="erreur">{SERVEUR ? 'Le signalement n’a pas pu être envoyé. Vérifiez la connexion, puis réessayez.' : 'Le signalement n’a pas pu être enregistré sur cet appareil. Vérifiez l’espace disponible, puis réessayez.'}</Avis>}
        <button className="btn principal" style={{ justifySelf: 'start' }}><Icone nom="flag" />{SERVEUR ? 'Envoyer' : 'Enregistrer'} le signalement</button></form>}
    {!!dossiers.donnees?.length && <section className="pile" style={{ marginBlockStart: 32 }}><h2>Dossiers {SERVEUR ? 'envoyés depuis' : 'enregistrés sur'} cet appareil</h2><ul className="lignes">{dossiers.donnees.map((d) => <li key={d.reference} style={{ padding: '10px 14px' }}><strong>{d.reference}</strong><p className="second petit">{d.objet}. {SERVEUR ? 'Envoyé' : ETATS[d.etat]}.{d.decision && ` ${d.decision}`}</p></li>)}</ul></section>}
  </>
}
