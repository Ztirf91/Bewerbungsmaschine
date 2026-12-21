import { useId, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ArrowLeft, Eye, EyeOff } from 'lucide-react'
import { MaschinenBild } from '../maschine/MaschinenBild'
import { Marke } from './Marke'

export function Konto({ children }: { children: ReactNode }) {
  return (
    <div className="werkstatt konto">
      <header className="rahmen startkopf"><Marke /><Link to="/"><ArrowLeft size={16} /> Startseite</Link></header>
      <main className="rahmen">
        <div className="kontoinhalt">{children}</div>
        <aside aria-hidden="true">
          <MaschinenBild />
          <p>Weniger verbiegen. <em>Besser passen.</em></p>
        </aside>
      </main>
    </div>
  )
}

interface PasswortProps {
  wert: string
  setze: (wert: string) => void
  minimum?: number
  wiederholen?: boolean
}

export function Passwortfeld({ wert, setze, minimum, wiederholen }: PasswortProps) {
  const [sichtbar, zeige] = useState(false)
  const id = useId()
  const name = wiederholen ? 'Passwort wiederholen' : 'Passwort'
  return (
    <div>
      <label htmlFor={id}>{name}</label>
      <div className="relative">
        <input type={sichtbar ? 'text' : 'password'} id={id} required minLength={minimum}
          name={wiederholen ? 'confirmation' : 'password'}
          autoComplete={minimum ? 'new-password' : 'current-password'}
          value={wert} onChange={(e) => setze(e.target.value)} />
        <button type="button" className="absolute inset-y-0 right-0 grid w-12 place-items-center"
          onClick={() => zeige(!sichtbar)}
          aria-label={`${wiederholen ? 'Wiederholung' : 'Passwort'} ${sichtbar ? 'verbergen' : 'anzeigen'}`}>
          {sichtbar ? <EyeOff size={19} /> : <Eye size={19} />}
        </button>
      </div>
    </div>
  )
}
