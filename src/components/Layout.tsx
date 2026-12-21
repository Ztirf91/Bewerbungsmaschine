import { Suspense, useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigationType } from 'react-router'
import { ChartNoAxesColumn, Compass, FileText, ListChecks, LogOut, Menu, MessagesSquare, PenLine, Search, SlidersHorizontal } from 'lucide-react'
import { abmelden } from '../lib/supabase'
import { useMaschine } from '../maschine/maschine'
import { MaschinenPanel } from '../maschine/MaschinenPanel'
import { MaschinenProvider } from '../maschine/MaschinenProvider'
import { Befehlsleiste } from './Befehlsleiste'
import { Dialog } from './Dialog'
import { Ladehinweis } from './Ladehinweis'
import { Marke } from './Marke'

const bereiche = [
  { to: '/', label: 'Tracker', icon: ListChecks },
  { to: '/coach', label: 'Karrierecoach', icon: Compass },
  { to: '/stellensuche', label: 'Stellensuche', icon: Search },
  { to: '/lebenslauf', label: 'Lebenslauf', icon: FileText },
  { to: '/neu', label: 'Neue Bewerbung', icon: PenLine },
  { to: '/gespraech', label: 'Bewerbungsgespräch', icon: MessagesSquare },
  { to: '/nutzung', label: 'Nutzung', icon: ChartNoAxesColumn },
]

type Fenster = 'menü' | 'suche' | 'maschine' | null

function Arbeitsplatz() {
  const { pathname, hash } = useLocation()
  const aktion = useNavigationType()
  const [fenster, setFenster] = useState<Fenster>(null)
  const { arbeitet, status } = useMaschine()
  const fokus = useRef<HTMLElement>(null)
  const brief = pathname.startsWith('/bewerbung/')
  const titel = brief ? 'Bewerbung' : bereiche.find(b => b.to === pathname)?.label ?? 'Seite nicht gefunden'

  useEffect(() => {
    function taste(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        if (!document.querySelector('dialog[open], [aria-modal=true]') || fenster === 'suche') {
          setFenster(fenster === 'suche' ? null : 'suche')
        }
      }
    }
    window.addEventListener('keydown', taste)
    return () => window.removeEventListener('keydown', taste)
  }, [fenster])

  useEffect(() => {
    document.title = titel + ' · Die Bewerbungsmaschine'
    if (aktion !== 'POP' && !hash) {
      window.scrollTo(0, 0)
      fokus.current?.focus({ preventScroll: true })
    }
    return () => { document.title = 'Die Bewerbungsmaschine' }
  }, [pathname, aktion, titel, hash])

  function schliessen() { setFenster(null) }

  const links = (
    <nav aria-label="Bereiche der App" className="bereiche">
      {bereiche.map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to} end onClick={schliessen} className={brief && to === '/' ? 'zugeordnet' : undefined}>
          <Icon size={19} />{label}
        </NavLink>
      ))}
      <button type="button" onClick={() => setFenster('maschine')}><SlidersHorizontal size={19} />Maschine &amp; Ton</button>
      <button type="button" onClick={() => void abmelden()}><LogOut size={19} />Abmelden</button>
    </nav>
  )
  return (
    <div className={`werkstatt arbeitsraum ${brief ? 'briefmodus' : ''}`}>
      <a className="sprung" href="#inhalt">Zum Inhalt</a>
      <header className="steuerung">
        <Marke />
        <button className="suchen" type="button" onClick={() => setFenster('suche')} aria-label="Suchen" aria-keyshortcuts="Control+k Meta+k">
          <Search size={18} /><span>Suchen</span><kbd>Strg K</kbd>
        </button>
        <button className="menue" type="button" aria-label="Menü öffnen" onClick={() => setFenster('menü')}><Menu size={22} /></button>
        {links}
        <div role="status" className="aktivitaet">{arbeitet &&
          <button onClick={() => setFenster('maschine')}>{status || 'Die Maschine arbeitet …'}</button>}
        </div>
      </header>
      <main id="inhalt" ref={fokus} tabIndex={-1} className="arbeitsflaeche">
        <div key={pathname} className="seite-ein">
          <Suspense fallback={<Ladehinweis text="Seite wird geladen …" />}><Outlet /></Suspense>
        </div>
      </main>
      {fenster === 'menü' && <Dialog titel="Navigation" dunkel schliessen={schliessen}>{links}</Dialog>}
      {fenster === 'maschine' && <Dialog titel="Maschine & Ton" dunkel schliessen={schliessen}><MaschinenPanel /></Dialog>}
      {fenster === 'suche' && <Befehlsleiste onSchliessen={schliessen} />}
    </div>
  )
}

export function Layout() {
  return <MaschinenProvider><Arbeitsplatz /></MaschinenProvider>
}
