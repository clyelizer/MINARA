import { Link } from 'react-router-dom'
import { useClasse } from '@/store/profil'
import { Icone } from '@/ui'
export const LigneClasse = () => { const c = useClasse(); return <ul className="lignes"><li className="ligne"><Link to="/classe"><Icone nom="graduation-cap" /><span className="txt"><strong>Ma classe</strong><span>{c?.nom}</span></span><span className="lien">Changer</span></Link></li></ul> }
