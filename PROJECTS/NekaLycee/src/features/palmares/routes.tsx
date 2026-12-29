import { Navigate, Route, Routes } from 'react-router-dom'
import { Comprendre, Signaler } from './Autres'
import { Comparer, Fiche } from './Fiche'
import Palmares from './Palmares'

export default function RoutesPalmares() {
  return <Routes>
    <Route index element={<Palmares />} />
    <Route path="lycee/:slug" element={<Fiche />} />
    <Route path="comparer" element={<Comparer />} />
    <Route path="comprendre" element={<Comprendre />} />
    <Route path="signaler/:slug" element={<Signaler />} />
    <Route path="*" element={<Navigate to="/palmares" replace />} />
  </Routes>
}
