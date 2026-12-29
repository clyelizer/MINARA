import { Route, Routes } from 'react-router-dom'
import './examens.css'
import { Liste } from './Liste'
import { FicheSujet } from './FicheSujet'
import { Composer } from './Composer'
import { Regles } from './Regles'
import { Resultat } from './Resultat'

export default function Examens() {
  return (
    <Routes>
      <Route index element={<Liste />} />
      <Route path="regles" element={<Regles />} />
      <Route path=":id" element={<FicheSujet />} />
      <Route path=":id/composer" element={<Composer />} />
      <Route path=":id/resultat/:tentative" element={<Resultat />} />
      <Route path="*" element={<FicheSujet />} />
    </Routes>
  )
}
