import { useState } from 'react'
import { Link } from 'react-router'
import { ArrowDown, ArrowRight, ArrowUp, Check, ChevronRight, Compass, FileText, ListChecks, MessagesSquare, PenLine, Search } from 'lucide-react'
import { Marke } from '../components/Marke'
import { MaschinenBild } from '../maschine/MaschinenBild'

const schritte = [
  { icon: Compass, name: 'Karrierecoach', bild: 'coach', titel: 'Was soll sich für dich ändern?', text: 'Sprich mit dem Coach über deine Stärken und Wünsche. Aus euren Gesprächen entstehen berufliche Ziele und kleine Schritte, mit denen du eine Richtung ausprobieren kannst.' },
  { icon: Search, name: 'Stellensuche', bild: 'stellensuche', titel: 'Welche Stellen passen dazu?', text: 'Suche in mehreren Jobbörsen gleichzeitig. Übernimm Begriffe aus deinen Zielen, filtere die Treffer und merke dir interessante Stellen in diesem Browser.' },
  { icon: FileText, name: 'Lebenslauf', bild: 'lebenslauf', titel: 'Was bringst du schon mit?', text: 'Lies deinen Lebenslauf aus einer PDF ein oder füge den Text selbst ein. Ergänze deine Erfahrungen, wähle eine von fünf Vorlagen und passe Farbe und Foto an.' },
  { icon: PenLine, name: 'Neue Bewerbung', bild: 'neu', titel: 'Was spricht für dich?', text: 'Vergleiche eine Stellenanzeige mit deinem Lebenslauf. Prüfe Belege und Lücken, bearbeite den Entwurf Absatz für Absatz und lade deine Unterlagen als Word-Datei oder PDF herunter.' },
  { icon: ListChecks, name: 'Tracker', bild: 'tracker', titel: 'Wann lohnt sich Nachfragen?', text: 'Halte fest, was du abgeschickt hast und welche Antwort kam. Im Tracker siehst du offene Fristen, Gesprächstermine und deinen nächsten Schritt.' },
  { icon: MessagesSquare, name: 'Bewerbungsgespräch', bild: 'gespraech', titel: 'Wie erzählst du davon?', text: 'Plane deine Vorbereitung nach der Zeit, die dir bleibt. Übe im schriftlichen Probegespräch, erhalte Rückmeldung zu deinen Antworten und halte danach fest, was du gelernt hast.' },
]

// Die drei beschrifteten Teile der Maschine. `ausschnitt` wählt den Bildausschnitt aus maschine-frei.webp (design.css).
const teile = [
  { ausschnitt: 'scanner', name: 'Stärken-Scanner', titel: 'Findet, was für dich spricht', text: 'Die Maschine legt Stellenanzeige und Lebenslauf nebeneinander. Du siehst je Anforderung, welche deiner Erfahrungen sie belegt und wo noch etwas fehlt.' },
  { ausschnitt: 'filter', name: 'Floskelfilter', titel: 'Sortiert Phrasen aus', text: '„Hiermit bewerbe ich mich“ bleibt im Filter hängen. Dein Anschreiben beginnt mit dem, was du kannst, und nennt Belege statt Behauptungen.' },
  { ausschnitt: 'regler', name: 'Mehr Ich', titel: 'Du bestimmst den Ton', text: 'Fünf Stufen von nüchtern bis mutig. Du drehst am Regler, bis der Brief nach dir klingt, und überarbeitest jeden Absatz einzeln.' },
]

const versprechen = ['Nichts wird automatisch verschickt', 'Anschreiben und Lebenslauf als Word und PDF', 'Mehrere Jobbörsen in einer Suche']

function Anfrage() {
  return <Link className="hauptaktion" to="/login?modus=registrieren">Zugang anfragen <ArrowRight size={19} /></Link>
}

export function StartPage() {
  const [wahl, setWahl] = useState(0)
  const schritt = schritte[wahl]!
  return (
    <div className="werkstatt einstieg" id="oben">
      <header className="rahmen startkopf">
        <Marke />
        <nav aria-label="Startseite">
          <a className="hidden sm:inline-flex" href="#einblick">Funktionen</a>
          <a className="hidden sm:inline-flex" href="#zugang">Zugang</a>
          <Link className="anmelden" to="/login">Anmelden <ArrowRight size={16} /></Link>
        </nav>
      </header>
      <main>
        <section className="rahmen auftakt">
          <div className="buehne"><MaschinenBild /></div>
          <div className="botschaft">
            <p className="rubrik">Deine Karrierewerkstatt</p>
            <h1>Weniger verbiegen.<br /><em>Besser passen.</em></h1>
            <p className="vorspann">Kläre mit dem Karrierecoach, wohin du willst. Finde passende Stellen und schreibe mit KI-Unterstützung Bewerbungen, die nach dir klingen.</p>
            <div className="aktionen">
              <Anfrage />
              <a href="#einblick">So funktioniert’s <ArrowDown size={17} /></a>
            </div>
            <p className="freigabe-info">Der Betreiber schaltet deinen Zugang einmalig frei.</p>
            <ul className="versprechen">
              {versprechen.map(punkt => <li key={punkt}><Check size={17} />{punkt}</li>)}
            </ul>
          </div>
        </section>

        <section className="rahmen werk" aria-labelledby="werk-titel">
          <p className="rubrik">Was in der Maschine steckt</p>
          <h2 id="werk-titel">Drei Teile.<br /><em>Ein Brief, der nach dir klingt.</em></h2>
          <ol>
            {teile.map((teil, index) => (
              <li key={teil.name}>
                <div className={`teilbild teilbild-${teil.ausschnitt}`} aria-hidden="true" />
                <p className="teilname"><span>{String(index + 1).padStart(2, '0')}</span>{teil.name}</p>
                <h3>{teil.titel}</h3>
                <p>{teil.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="einblick" className="einblick">
          <div className="rahmen">
            <p className="rubrik">So funktioniert’s</p>
            <h2>Die Arbeitswelt verändert sich.<br /><em>Bist du vorbereitet?</em></h2>
            <div className="rundgang">
              <div role="group" aria-label="Funktion ansehen">
                {schritte.map(({ name, icon: Icon }, index) => (
                  <button type="button" key={name} onClick={() => setWahl(index)}
                    aria-pressed={wahl === index} aria-controls="ausschnitt">
                    <Icon size={21} /><span>{name}</span><ChevronRight size={18} />
                  </button>
                ))}
              </div>
              <article id="ausschnitt" aria-live="polite" aria-atomic="true">
                <h3>{schritt.titel}</h3>
                <p>{schritt.text}</p>
                <figure>
                  <img key={schritt.bild} loading="lazy" src={`/media/einblick-${schritt.bild}.webp`} width="974" height="430"
                    alt={`Einblick in den Bereich „${schritt.name}“`} />
                </figure>
              </article>
            </div>
          </div>
        </section>
        <section className="rahmen zugang" id="zugang">
          <div>
            <p className="rubrik">Dein Zugang</p>
            <h2>Du entscheidest,<br /><em>was rausgeht.</em></h2>
          </div>
          <div>
            <p>Die Maschine hilft dir beim Entwerfen. Du prüfst die Unterlagen und verschickst sie selbst.</p>
            <p className="mt-4">Lege deine E-Mail-Adresse und dein Passwort fest. Nach der einmaligen Freigabe durch den Betreiber kannst du loslegen.</p>
            <div className="aktionen"><Anfrage /><Link to="/login">Schon dabei? Anmelden</Link></div>
          </div>
        </section>
      </main>
      <footer className="rahmen startkopf">
        <Marke />
        <a href="#oben">Nach oben <ArrowUp size={16} /></a>
      </footer>
    </div>
  )
}
