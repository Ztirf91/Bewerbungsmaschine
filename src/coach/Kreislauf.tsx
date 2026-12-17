import type { ReactNode } from 'react'
import { formatiereDatum } from '../lib/datum'
import type { Idee } from '../types'
import type { KreislaufStand } from './kreislaufStand'

/** Farben nah an Wait But Why: Blau = Du/Wollen, Gelb = Welt/Realität, Grün = Zielpool, Orange = Weg. */
const FARBE = {
  du: { fuellung: '#c8e4f7', rand: '#2b7bb4', schrift: '#1a4d73' },
  welt: { fuellung: '#f7e98a', rand: '#c4a000', schrift: '#5c4a00' },
  ziel: { fuellung: '#b8e086', rand: '#3f8a28', schrift: '#245018' },
  weg: { fuellung: '#f5c48a', rand: '#e07020', schrift: '#8a3a08' },
  frage: '#d9382b',
  rand: '#1a1a1a',
}

interface KreislaufProps {
  stand: KreislaufStand
  duAm: string | null
  weltAm: string | null
  ziele: Idee[]
}

function kuerze(text: string, laenge: number): string {
  return text.length <= laenge ? text : `${text.slice(0, laenge - 1).trimEnd()}…`
}

function mehrzahl(anzahl: number, eins: string, viele: string): string {
  return anzahl === 1 ? `1 ${eins}` : `${anzahl} ${viele}`
}

/**
 * Ablauf-Grafik nach Tim Urban (Wait But Why): Wollen × Realität → Zielpool → Strategie ↔ Erfahrung,
 * darunter „ein sich änderndes Du“ und „eine sich ändernde Welt“.
 */
export function Kreislauf({ stand, duAm, weltAm, ziele }: KreislaufProps) {
  const ziel = ziele[0] ?? null
  const status = {
    du: duAm ? `Stand ${formatiereDatum(duAm)}` : 'noch leer',
    welt: weltAm ? `Stand ${formatiereDatum(weltAm)}` : 'noch leer',
    ziele: ziele.length === 0 ? 'noch leer' : mehrzahl(ziele.length, 'Ziel', 'Ziele'),
    strategie: ziel ? kuerze(ziel.titel, 28) : 'kein Ziel gewählt',
    erfahrung: mehrzahl(stand.rueckmeldungen, 'Rückmeldung', 'Rückmeldungen'),
  }
  const hinweise = [
    stand.neuSeitDu > 0 &&
      `${mehrzahl(stand.neuSeitDu, 'neue Rückmeldung', 'neue Rückmeldungen')} seit deinem letzten Stand unter „Wer du bist“.`,
    stand.neuSeitWelt > 0 &&
      `${mehrzahl(stand.neuSeitWelt, 'neue Rückmeldung', 'neue Rückmeldungen')}, seit du „Was die Welt braucht“ zuletzt gespeichert hast.`,
    stand.zielFrage && 'Seit du das Ziel zuletzt angefasst hast, kam eine Absage, eine Zusage oder ein Gespräch. Noch das richtige Ziel?',
  ].filter((hinweis): hinweis is string => Boolean(hinweis))

  const punkte = ziele.slice(0, 7).map((_, i) => {
    const farben = ['#d9382b', '#2b7bb4', '#e07020', '#3f8a28', '#7c3aed', '#c4a000', '#0d9488']
    const x = 392 + (i % 3) * 16 - 8
    const y = 348 + Math.floor(i / 3) * 16
    return { x, y, farbe: farben[i]! }
  })

  return (
    <nav aria-label="Ablauf des Karrierecoachs" className="space-y-3">
      <svg viewBox="0 0 860 700" className="hidden w-full md:block" role="img" aria-labelledby="kreislauf-titel">
        <title id="kreislauf-titel">
          Wollen und Realität treffen sich im Zielpool. Darüber Strategie und Erfahrung. Darunter ein sich änderndes Du und
          eine sich ändernde Welt.
        </title>
        <defs>
          {(['du', 'welt', 'weg'] as const).map((art) => (
            <Pfeilspitze key={art} id={`spitze-${art}`} farbe={FARBE[art].rand} />
          ))}
          <Pfeilspitze id="spitze-frage" farbe={FARBE.frage} groesse={3.4} />
          <Pfeilspitze id="spitze-schwarz" farbe={FARBE.rand} groesse={4} />
        </defs>

        {/* Große rote Bögen: makro umsteuern / noch das richtige Ziel? */}
        <Ziel href="#strategie" titel="Grundsätzlich umsteuern, wenn nötig. Zur Strategie">
          <Bogen d="M 168 520 C 48 420, 48 160, 250 78" farbe={FARBE.frage} spitze="frage" dick={8} />
          <Zeilen
            x={52}
            y={250}
            anker="middle"
            farbe={FARBE.frage}
            groesse={13}
            fett
            drehen={-72}
            zeilen={['Grundsätzlich umsteuern,', 'wenn nötig']}
          />
        </Ziel>
        <Ziel href="#ziele" titel="Noch das richtige Ziel? Zu den Zielen">
          <Bogen d="M 610 78 C 812 160, 812 420, 692 520" farbe={FARBE.frage} spitze="frage" dick={stand.zielFrage ? 10 : 8} />
          <Zeilen
            x={808}
            y={250}
            anker="middle"
            farbe={FARBE.frage}
            groesse={13}
            fett
            drehen={72}
            zeilen={['Noch das richtige', 'Ziel?']}
          />
          {stand.zielFrage && <Abzeichen x={790} y={180} text="!" />}
        </Ziel>

        {/* Erfahrung (oben) */}
        <Ziel href="#erfahrung" titel={`Erfahrung: ${status.erfahrung}`}>
          <circle cx={430} cy={88} r={70} fill={FARBE.weg.fuellung} stroke={FARBE.rand} strokeWidth={3.5} />
          <Zeilen x={430} y={68} farbe={FARBE.weg.schrift} groesse={13} fett zeilen={['Ergebnisse /']} />
          <Zeilen x={430} y={86} farbe={FARBE.weg.schrift} groesse={13} fett zeilen={['Rückmeldung /']} />
          <Zeilen x={430} y={104} farbe={FARBE.weg.schrift} groesse={13} fett zeilen={['neue Infos']} />
          <Zeilen x={430} y={130} farbe={FARBE.rand} groesse={11} zeilen={[status.erfahrung]} />
        </Ziel>

        {/* Erfahrung-Schleife: Handeln / Anpassen */}
        <Bogen d="M 348 230 C 280 200, 280 120, 362 100" farbe={FARBE.weg.rand} spitze="weg" dick={4} />
        <Zeilen x={268} y={168} anker="end" farbe={FARBE.weg.schrift} groesse={13} fett zeilen={['Handeln']} />
        <Bogen d="M 498 100 C 580 120, 580 200, 512 230" farbe={FARBE.weg.rand} spitze="weg" dick={4} />
        <Zeilen x={592} y={168} anker="start" farbe={FARBE.weg.schrift} groesse={13} fett zeilen={['Anpassen']} />
        <Zeilen x={430} y={168} farbe={FARBE.weg.schrift} groesse={12} fett zeilen={['Erfahrung']} />

        {/* Strategie */}
        <Ziel href="#strategie" titel={`Strategie: ${status.strategie}`}>
          <rect x={310} y={228} width={240} height={64} rx={12} fill={FARBE.weg.fuellung} stroke={FARBE.rand} strokeWidth={3.5} />
          <Zeilen x={430} y={254} farbe={FARBE.weg.schrift} groesse={18} fett zeilen={['Strategie']} />
          <Zeilen x={430} y={276} farbe={FARBE.rand} groesse={11} zeilen={[status.strategie]} />
        </Ziel>

        {/* Vom Zielpool zur Strategie */}
        <Bogen d="M 430 330 L 430 300" farbe={FARBE.rand} spitze="schwarz" dick={3} />
        <Zeilen x={418} y={318} anker="end" farbe={FARBE.weg.schrift} groesse={11} fett zeilen={['Strategie bilden']} />
        <circle cx={456} cy={318} r={5} fill={FARBE.frage} />
        <Zeilen x={466} y={322} anker="start" farbe={FARBE.frage} groesse={11} fett zeilen={['Ziel wählen']} />

        {/* Wollen | Zielpool | Realität – wie im WBW-Venn */}
        <Ziel href="#du" titel="Wollen: Wer du bist">
          <rect x={168} y={340} width={200} height={100} rx={14} fill={FARBE.du.fuellung} stroke={FARBE.rand} strokeWidth={3.5} />
          <Zeilen x={248} y={392} farbe={FARBE.du.schrift} groesse={20} fett zeilen={['Wollen']} />
        </Ziel>
        <Ziel href="#welt" titel="Realität: Was die Welt braucht">
          <rect x={492} y={340} width={200} height={100} rx={14} fill={FARBE.welt.fuellung} stroke={FARBE.rand} strokeWidth={3.5} />
          <Zeilen x={612} y={392} farbe={FARBE.welt.schrift} groesse={20} fett zeilen={['Realität']} />
        </Ziel>
        <Ziel href="#ziele" titel={`Zielpool: ${status.ziele}`}>
          <rect x={348} y={328} width={164} height={124} rx={16} fill={FARBE.ziel.fuellung} stroke={FARBE.rand} strokeWidth={3.5} />
          {punkte.map((punkt, i) => (
            <circle key={i} cx={punkt.x} cy={punkt.y} r={5.5} fill={punkt.farbe} stroke={FARBE.rand} strokeWidth={1} />
          ))}
          {ziele.length === 0 && <circle cx={430} cy={372} r={6} fill={FARBE.frage} stroke={FARBE.rand} strokeWidth={1} />}
          <Zeilen x={430} y={412} farbe={FARBE.ziel.schrift} groesse={15} fett zeilen={['Zielpool']} />
          <Zeilen x={430} y={432} farbe={FARBE.rand} groesse={11} zeilen={[status.ziele]} />
        </Ziel>

        {/* Entwicklung: Wollen ↔ ein sich änderndes Du */}
        <Bogen
          d="M 210 442 C 120 470, 100 540, 168 580"
          farbe={FARBE.du.rand}
          spitze="du"
          dick={stand.neuSeitDu > 0 ? 5.5 : 3.5}
        />
        <Zeilen x={112} y={500} anker="end" farbe={FARBE.du.schrift} groesse={12} fett zeilen={['Nachdenken']} />
        {stand.neuSeitDu > 0 && <Abzeichen x={88} y={470} text={String(stand.neuSeitDu)} />}
        <Bogen d="M 250 600 C 300 560, 310 500, 290 442" farbe={FARBE.du.rand} spitze="du" dick={3.5} />
        <Zeilen x={318} y={530} anker="start" farbe={FARBE.du.schrift} groesse={12} fett zeilen={['Anpassen']} />
        <Zeilen x={200} y={508} farbe={FARBE.du.schrift} groesse={11} fett zeilen={['Entwicklung']} />

        <Ziel href="#du" titel={`Ein sich änderndes Du: ${status.du}`}>
          <circle cx={210} cy={620} r={58} fill={FARBE.du.fuellung} stroke={FARBE.rand} strokeWidth={3.5} />
          <Zeilen x={210} y={604} farbe={FARBE.du.schrift} groesse={13} fett zeilen={['Ein sich']} />
          <Zeilen x={210} y={622} farbe={FARBE.du.schrift} groesse={13} fett zeilen={['änderndes Du']} />
          <Zeilen x={210} y={646} farbe={FARBE.rand} groesse={11} zeilen={[status.du]} />
        </Ziel>

        {/* Lernen: Realität ↔ eine sich ändernde Welt */}
        <Bogen
          d="M 650 442 C 740 470, 760 540, 692 580"
          farbe={FARBE.welt.rand}
          spitze="welt"
          dick={stand.neuSeitWelt > 0 ? 5.5 : 3.5}
        />
        <Zeilen x={748} y={500} anker="start" farbe={FARBE.welt.schrift} groesse={12} fett zeilen={['Lernen,', 'dranbleiben']} />
        {stand.neuSeitWelt > 0 && <Abzeichen x={772} y={470} text={String(stand.neuSeitWelt)} />}
        <Bogen d="M 610 600 C 560 560, 550 500, 570 442" farbe={FARBE.welt.rand} spitze="welt" dick={3.5} />
        <Zeilen x={542} y={530} anker="end" farbe={FARBE.welt.schrift} groesse={12} fett zeilen={['Anpassen']} />
        <Zeilen x={660} y={508} farbe={FARBE.welt.schrift} groesse={11} fett zeilen={['Lernen']} />

        <Ziel href="#welt" titel={`Eine sich ändernde Welt: ${status.welt}`}>
          <circle cx={650} cy={620} r={58} fill={FARBE.welt.fuellung} stroke={FARBE.rand} strokeWidth={3.5} />
          <Zeilen x={650} y={604} farbe={FARBE.welt.schrift} groesse={13} fett zeilen={['Eine sich']} />
          <Zeilen x={650} y={622} farbe={FARBE.welt.schrift} groesse={13} fett zeilen={['ändernde Welt']} />
          <Zeilen x={650} y={646} farbe={FARBE.rand} groesse={11} zeilen={[status.welt]} />
        </Ziel>
      </svg>

      <ol className="space-y-2 md:hidden">
        {[
          { href: '#du', name: 'Wollen · ein sich änderndes Du', text: status.du },
          { href: '#welt', name: 'Realität · eine sich ändernde Welt', text: status.welt },
          { href: '#ziele', name: 'Zielpool', text: status.ziele },
          { href: '#strategie', name: 'Strategie', text: status.strategie },
          { href: '#erfahrung', name: 'Erfahrung', text: status.erfahrung },
        ].map((station) => (
          <li key={station.href}>
            <a href={station.href} className="flex justify-between gap-3 rounded-md border border-gray-200 bg-white px-3 py-2 text-sm">
              <span className="font-medium">{station.name}</span>
              <span className="text-gray-600">{station.text}</span>
            </a>
          </li>
        ))}
      </ol>

      <div role="status" className="text-center text-sm">
        {hinweise.length > 0 ? (
          <ul className="space-y-1 text-amber-900">
            {hinweise.map((hinweis) => (
              <li key={hinweis}>{hinweis}</li>
            ))}
          </ul>
        ) : (
          <p className="text-gray-600">
            Wollen und Realität treffen sich im Zielpool. Erfahrung fließt zurück in die Strategie – und manchmal in dich
            oder in die Welt.
          </p>
        )}
      </div>
    </nav>
  )
}

function Pfeilspitze({ id, farbe, groesse = 5 }: { id: string; farbe: string; groesse?: number }) {
  return (
    <marker id={id} viewBox="0 0 10 10" refX={7} refY={5} markerWidth={groesse} markerHeight={groesse} orient="auto-start-reverse">
      <path d="M 0 0 L 10 5 L 0 10 z" fill={farbe} />
    </marker>
  )
}

function Bogen({ d, farbe, spitze, dick = 3 }: { d: string; farbe: string; spitze: string; dick?: number }) {
  return <path d={d} fill="none" stroke={farbe} strokeWidth={dick} strokeLinecap="round" markerEnd={`url(#spitze-${spitze})`} />
}

function Ziel({ href, titel, children }: { href: string; titel: string; children: ReactNode }) {
  return (
    <a href={href} aria-label={titel} className="cursor-pointer hover:opacity-85">
      <title>{titel}</title>
      {children}
    </a>
  )
}

function Zeilen({
  x,
  y,
  zeilen,
  farbe,
  groesse,
  fett = false,
  anker = 'middle',
  drehen,
}: {
  x: number
  y: number
  zeilen: string[]
  farbe: string
  groesse: number
  fett?: boolean
  anker?: 'start' | 'middle' | 'end'
  drehen?: number
}) {
  return (
    <text
      x={x}
      y={y}
      fill={farbe}
      fontSize={groesse}
      fontWeight={fett ? 700 : 400}
      textAnchor={anker}
      fontFamily="inherit"
      transform={drehen !== undefined ? `rotate(${drehen} ${x} ${y})` : undefined}
    >
      {zeilen.map((zeile, index) => (
        <tspan key={index} x={x} dy={index === 0 ? 0 : groesse * 1.25}>
          {zeile}
        </tspan>
      ))}
    </text>
  )
}

function Abzeichen({ x, y, text }: { x: number; y: number; text: string }) {
  return (
    <g aria-hidden="true">
      <circle cx={x} cy={y} r={11} fill="#e07020" className="motion-safe:animate-pulse" />
      <text x={x} y={y + 4} fill="white" fontSize={12} fontWeight={700} textAnchor="middle">
        {text}
      </text>
    </g>
  )
}
