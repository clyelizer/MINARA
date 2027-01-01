import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { classe, pluriel, ressource } from '@/data'
import { octets, retirer, useTelechargements } from '@/store/telechargements'
import { Avis, Chargement, EnTete, Icone, Vide } from '@/ui'
/** Une copie téléchargée reste lisible même quand sa classe n'est pas chargée. Les anciennes fiches retirées n'ont pas d'exercices. */
const titreDe = (c: Blob | string) => { try { const d = JSON.parse(c as string) as { titre?: string; exercices?: unknown }; return d.exercices ? d.titre : undefined } catch { return undefined } }
export default function Telechargements() {
  const { donnees, erreur } = useTelechargements()
  const [libre, setLibre] = useState<number>()
  useEffect(() => { void navigator.storage?.estimate?.().then((e) => setLibre((e.quota ?? 0) - (e.usage ?? 0)), () => {}) }, [donnees])
  if (erreur) return <><EnTete titre="Téléchargements" /><Avis ton="erreur" icone="warning-circle">Le stockage de ce navigateur est inaccessible. La navigation privée peut en être la cause.</Avis></>
  if (!donnees) return <><EnTete titre="Téléchargements" /><Chargement /></>
  const total = donnees.reduce((s, t) => s + t.octets, 0)
  return <><EnTete titre="Téléchargements" sous={donnees.length ? `${pluriel(donnees.length, 'document')}, ${octets(total)}` : undefined} /><div className="pile-l">
    {donnees.length ? <ul className="lignes">{donnees.map((t) => { const r = ressource(t.ressource), titre = r?.titre ?? titreDe(t.contenu); return <li key={t.ressource} className="ligne">
      <Link to={titre ? `/bibliotheque/lire/${t.ressource}` : '/bibliotheque'}><Icone nom="file-text" /><span className="txt"><strong>{titre ?? 'Document retiré du catalogue'}</strong><span>{classe(t.classe)?.court}, {octets(t.octets)}</span></span></Link>
      <button className="btn discret carre" aria-label={`Retirer ${titre ?? 'ce document'} du téléphone`} onClick={() => void retirer(t.ressource)}><Icone nom="trash" /></button></li> })}</ul>
      : <Vide action={<Link className="btn" to="/cours">Voir mes cours</Link>}>Rien n’est encore téléchargé. Le bouton « Télécharger » d’un document le garde sur ce téléphone, lisible sans réseau.</Vide>}
    <Avis icone="hard-drives">{libre && libre > 0 ? `Environ ${octets(libre)} disponibles pour NekaLycee. ` : ''}Le navigateur peut effacer les données d’un site resté longtemps sans visite. Installer NekaLycee sur l’écran d’accueil réduit ce risque.</Avis>
  </div></>
}
