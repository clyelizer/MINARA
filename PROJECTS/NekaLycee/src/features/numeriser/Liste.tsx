import { useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { classe, matiere, pluriel } from '@/data'
import { useClasse } from '@/store/profil'
import { octets } from '@/store/telechargements'
import { Avis, Chargement, EnTete, Icone } from '@/ui'
import { BoutonsAjout, useAjout } from './commun'
import { creer, supprimer, useDocuments } from './depot'

export function Liste() {
  const c = useClasse()!; const aller = useNavigate(); const { donnees, erreur } = useDocuments(); const cree = useRef('')
  const a = useAjout(async () => (cree.current = await creer(c.id)), (doc, pages) => {
    if (!pages.length) void supprimer(doc)
    else aller(pages.length === 1 ? `/numeriser/${doc}/${pages[0]}` : `/numeriser/${doc}`)
  })
  return <><EnTete titre="Numériser" sous="Photographie un cahier ou une feuille, et garde un PDF net." /><div className="pile-l">
    <BoutonsAjout a={a} />
    {a.erreur && <Avis ton="erreur" icone="warning-circle">{a.erreur}</Avis>}
    {erreur ? <Avis ton="erreur" icone="warning-circle">Le stockage de ce navigateur est inaccessible. La navigation privée peut en être la cause.</Avis>
      : !donnees ? <Chargement />
        : donnees.filter((d) => d.pages.length).length > 0 && <section className="pile"><h2>Mes documents</h2><ul className="lignes">{donnees.filter((d) => d.pages.length).map((d) => <li key={d.id} className="ligne"><Link to={`/numeriser/${d.id}`}><Icone nom="file-pdf" /><span className="txt"><strong>{d.titre}</strong><span>{[matiere(d.matiere)?.nom, d.classe !== c.id && classe(d.classe)?.court, pluriel(d.pages.length, 'page'), octets(d.octets)].filter(Boolean).join(', ')}</span></span><Icone nom="caret-right" /></Link></li>)}</ul></section>}
    <section className="pile"><h2>Pour une page bien lisible</h2><ul className="puces"><li>Pose la feuille à plat sur une surface plus sombre qu’elle.</li><li>Place-toi près d’une fenêtre, sans faire d’ombre.</li><li>Cadre les quatre coins de la feuille.</li></ul></section>
    <Avis icone="lock-simple">Tout se passe sur ton téléphone, même sans connexion. Tes photos ne sont envoyées à personne.</Avis>
  </div></>
}
