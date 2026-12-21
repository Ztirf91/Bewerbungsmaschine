import { Link } from 'react-router'
import { MaschinenBild } from '../maschine/MaschinenBild'

// Öffentliche Startseite vor dem Login. Zeigt, was die App ist, und führt zu Anmeldung oder Zugangsanfrage.
// Kein Zugriff auf Daten und kein KI-Aufruf: Hier gibt es nichts, was eine Freigabe bräuchte.

// Die sechs Reiter der App, in der Reihenfolge der Leiste nach dem Login. Jeder mit dem einen Nutzen, den man davon hat.
const REITER = [
  { name: 'Karrierecoach', nutzen: 'Finde heraus, wohin du willst. Im Gespräch, nicht per Test.' },
  { name: 'Lebenslauf', nutzen: 'Einmal eingeben, für jede Stelle passend gesetzt.' },
  { name: 'Stellensuche', nutzen: 'Mehrere Börsen zugleich, die drei besten oben.' },
  { name: 'Neue Bewerbung', nutzen: 'Erst prüfen, ob es passt. Dann schreiben, ohne Floskeln.' },
  { name: 'Tracker', nutzen: 'Alle Bewerbungen auf einen Blick. Was raus ist, was offen ist, wer geantwortet hat.' },
  { name: 'Bewerbungsgespräch', nutzen: 'Vorbereitet hineingehen.' },
]

export function StartPage() {
  return (
    <div className="werkstatt min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-5 lg:px-6">
        <span className="font-titel text-lg font-bold whitespace-nowrap sm:text-xl">Die Bewerbungsmaschine</span>
        <nav aria-label="Zugang" className="flex items-center gap-2 text-sm sm:gap-4 sm:text-base">
          <Link to="/login" className="rounded-full px-3 py-2 hover:bg-white/10">
            Anmelden
          </Link>
          {/* Auf dem Handy steht dieser Knopf groß direkt darunter; zweimal nebeneinander wäre die Leiste zu voll. */}
          <Link to="/login?modus=registrieren" className="hidden rounded-full border border-white/40 px-4 py-2 hover:border-white/70 sm:inline-block">
            Zugang anfragen
          </Link>
        </nav>
      </header>

      <main className="mx-auto flex max-w-6xl flex-col px-4 pb-16 lg:px-6">
        {/* Immer zuerst die Maschine, dann Slogan und Knopf. Sie ist so hoch begrenzt, dass der Slogan noch in den ersten Blick passt. */}
        <section className="order-2 pt-2 text-center sm:pt-4">
          <h1 className="font-titel text-[2.6rem] leading-[1.04] font-normal tracking-tight sm:text-7xl lg:text-[5.25rem]">
            Weniger verbiegen.
            <br />
            <span className="text-[#ffa45c] italic">Besser passen.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-tinte/80">
            Von der Frage, wohin du willst, bis zum abgeschickten Brief: eine Werkstatt für Bewerbungen, die nach dir klingen.
          </p>
          <div className="mt-7">
            <Link
              to="/login?modus=registrieren"
              className="inline-block rounded-full bg-orange px-7 py-3.5 text-lg font-bold text-[#1b1206] hover:brightness-110"
            >
              Zugang anfragen
            </Link>
          </div>
          <p className="mt-3 text-sm text-tinte/70">Zugang gibt es nur nach Freigabe durch den Betreiber.</p>
        </section>

        <div className="order-1 mx-auto w-full max-w-[min(48rem,calc(46vh*1536/1024))]">
          <MaschinenBild />
        </div>

        {/* Direkt auf dem dunklen Grund, ohne helles Blatt: sechs Zeilen mit feinen Linien. */}
        <section className="order-3 mt-14 sm:mt-20" aria-labelledby="reiter">
          <h2 id="reiter" className="font-titel text-3xl font-normal sm:text-4xl">
            Alles für deine Bewerbung an einem Ort.
          </h2>
          <dl className="mt-6 sm:mt-8">
            {REITER.map((reiter) => (
              <div key={reiter.name} className="grid gap-1 border-t border-white/15 py-5 sm:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] sm:items-baseline sm:gap-8 sm:py-6">
                <dt className="font-titel text-2xl sm:text-3xl">{reiter.name}</dt>
                <dd className="text-lg leading-snug text-tinte/80">{reiter.nutzen}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
    </div>
  )
}
