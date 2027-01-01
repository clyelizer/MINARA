import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, MemoryRouter } from 'react-router-dom'
import '@/styles/base.css'
import '@/styles/atelier-cahier.css'
import { appliquerTheme } from '@/store/profil'
import { App } from './App'
const Routeur = import.meta.env.VITE_ROUTER === 'memoire' ? MemoryRouter : BrowserRouter
appliquerTheme()
createRoot(document.getElementById('racine')!).render(<StrictMode><Routeur><App /></Routeur></StrictMode>)
