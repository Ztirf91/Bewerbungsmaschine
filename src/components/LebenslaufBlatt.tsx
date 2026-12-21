import type { CSSProperties, ReactNode } from 'react'
import type { LebenslaufDokument } from '../types'
import { zeitraum } from '../lib/lebenslauf'

/**
 * Dieselbe Anordnung für die Vorschau, den Druck und sinngemäß die Word-Datei.
 * Die Vorlage setzt nur eine Klasse; Farben, Schrift und Spalten stehen in index.css (cv-…).
 * „Atelier“ ordnet die Abschnitte zusätzlich in Seitenleiste und Hauptteil.
 */
export function LebenslaufBlatt({
  name,
  kontakt,
  dokument,
  fotoUrl,
}: {
  name: string
  kontakt: string
  dokument: LebenslaufDokument
  /** Vorschau-Adresse des Profilfotos. Ohne Foto bleibt der Kopf wie bisher. */
  fotoUrl?: string | null
}) {
  const vorlage = dokument.vorlage ?? 'klassisch'
  const kontaktTeile = kontakt
    .split('·')
    .map((teil) => teil.trim())
    .filter(Boolean)

  const profil = (
    <section className="cv-abschnitt cv-profil-abschnitt">
      <h2 className="cv-profil-titel">Profil</h2>
      {dokument.kurzprofil ? (
        <p className="cv-profil">{dokument.kurzprofil}</p>
      ) : (
        <p className="cv-profil cv-leer">Hier steht dein Profiltext.</p>
      )}
    </section>
  )

  const erfahrung = dokument.stationen.length > 0 && (
    <section className="cv-abschnitt">
      <h2>Berufserfahrung</h2>
      {dokument.stationen.map((station, index) => (
        <Station
          key={index}
          titel={[station.rolle, station.arbeitgeber].filter(Boolean).join(' · ')}
          datum={zeitraum(station.von, station.bis)}
          ort={station.ort}
        >
          {station.punkte.length > 0 && (
            <ul>
              {station.punkte.map((punkt, punktIndex) => (
                <li key={punktIndex}>{punkt}</li>
              ))}
            </ul>
          )}
        </Station>
      ))}
    </section>
  )

  const ausbildung = dokument.ausbildung.length > 0 && (
    <section className="cv-abschnitt">
      <h2>Ausbildung</h2>
      {dokument.ausbildung.map((eintrag, index) => (
        <Station
          key={index}
          titel={[eintrag.abschluss, eintrag.stelle].filter(Boolean).join(' · ')}
          datum={zeitraum(eintrag.von, eintrag.bis)}
          ort={eintrag.ort}
        />
      ))}
    </section>
  )

  // Selbst gewählte Hauptfarbe: Die Regeln in index.css lesen sie als --cv-akzent.
  const farbe = dokument.farbe ? ({ '--cv-akzent': dokument.farbe } as CSSProperties) : undefined

  const foto = fotoUrl ? <img src={fotoUrl} alt="" className="cv-foto" /> : null

  if (vorlage === 'zweispaltig') {
    return (
      <article className="cv-blatt cv-zweispaltig" style={farbe}>
        <aside className="cv-seite">
          {foto}
          <p className="cv-kicker">Lebenslauf</p>
          <h1 className="cv-name">{name || 'Lebenslauf'}</h1>
          {kontaktTeile.length > 0 && (
            <ul className="cv-liste cv-kontakt">
              {kontaktTeile.map((teil) => (
                <li key={teil}>{teil}</li>
              ))}
            </ul>
          )}
          <Liste titel="Kenntnisse" eintraege={dokument.kenntnisse} />
          <Liste titel="Sprachen" eintraege={dokument.sprachen} />
        </aside>
        <div className="cv-haupt">
          {profil}
          {erfahrung}
          {ausbildung}
        </div>
      </article>
    )
  }

  return (
    <article className={`cv-blatt cv-${vorlage}`} style={farbe}>
      <header className="cv-kopf">
        <div className="cv-kopf-text">
          {vorlage === 'modern' && <p className="cv-kicker">Lebenslauf</p>}
          <h1 className="cv-name">{name || 'Lebenslauf'}</h1>
          {kontakt && <p className="cv-kontakt">{kontakt}</p>}
        </div>
        {foto}
      </header>
      {profil}
      {erfahrung}
      {ausbildung}
      {dokument.kenntnisse.length > 0 && (
        <section className="cv-abschnitt">
          <h2>Kenntnisse</h2>
          <Chips eintraege={dokument.kenntnisse} />
        </section>
      )}
      {dokument.sprachen.length > 0 && (
        <section className="cv-abschnitt">
          <h2>Sprachen</h2>
          <Chips eintraege={dokument.sprachen} />
        </section>
      )}
    </article>
  )
}

function Station({ titel, datum, ort, children }: { titel: string; datum: string; ort: string; children?: ReactNode }) {
  return (
    <div className="cv-station">
      <div className="cv-inhalt">
        <p className="cv-rolle">{titel}</p>
        {ort && <p className="cv-meta">{ort}</p>}
        {children}
      </div>
      <p className="cv-datum">{datum}</p>
    </div>
  )
}

function Liste({ titel, eintraege }: { titel: string; eintraege: string[] }) {
  if (eintraege.length === 0) return null
  return (
    <section className="cv-abschnitt">
      <h2>{titel}</h2>
      <ul className="cv-liste">
        {eintraege.map((eintrag) => (
          <li key={eintrag}>{eintrag}</li>
        ))}
      </ul>
    </section>
  )
}

function Chips({ eintraege }: { eintraege: string[] }) {
  return (
    <ul className="cv-chips">
      {eintraege.map((eintrag) => (
        <li key={eintrag}>{eintrag}</li>
      ))}
    </ul>
  )
}
