import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// Nach einem neuen Deploy kennt eine noch offene Seite Dateien, die es auf dem Server nicht mehr gibt.
// Dann scheitert das Nachladen einzelner Teile (z. B. der Word-Export). Einmal neu laden behebt das.
window.addEventListener('vite:preloadError', () => {
  try {
    const zuletzt = Number(sessionStorage.getItem('neu-geladen-wegen-update') ?? 0)
    if (Date.now() - zuletzt < 60_000) return // nicht in einer Schleife neu laden
    sessionStorage.setItem('neu-geladen-wegen-update', String(Date.now()))
  } catch {
    return
  }
  window.location.reload()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
