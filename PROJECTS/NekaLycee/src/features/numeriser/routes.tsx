import { Route, Routes } from 'react-router-dom'
import { Document } from './Document'
import { Liste } from './Liste'
import { Page } from './Page'
import './numeriser.css'
export default function Numeriser() {
  return <Routes><Route index element={<Liste />} /><Route path=":id" element={<Document />} /><Route path=":id/:page" element={<Page />} /></Routes>
}
