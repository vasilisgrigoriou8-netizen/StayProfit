import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import PublicHome from './PublicHome'
import Account from './Account'
import './index.css'

const path = window.location.pathname.replace(/\/$/, '')
const page = path === '' ? <PublicHome /> : path === '/demo'
  ? <><div className="bg-emerald-900 p-2 text-center text-sm text-white">Δοκιμαστικό περιβάλλον · Τοπικά δεδομένα · <a href="/">Αρχική</a></div><App /></>
  : ['/login','/register','/app','/auth/callback','/forgot-password','/reset-password','/admin'].includes(path) ? <Account path={path} />
  : <main className="page-wrap"><h1>404 — Η σελίδα δεν βρέθηκε</h1><a href="/">Επιστροφή στην αρχική</a></main>
createRoot(document.getElementById('root')!).render(<StrictMode>{page}</StrictMode>)
