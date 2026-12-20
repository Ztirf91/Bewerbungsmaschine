import type { LebenslaufDokument, LebenslaufVorlage } from '../types'

export interface VorlagenStil {
  name: string
  beschreibung: string
  /** Farbe für die kleine Vorschau in der Auswahl */
  akzent: string
  word: {
    schrift: string
    akzent: string
    kopf: 'links' | 'mitte' | 'band'
    ueberschrift: 'linie' | 'versal' | 'mittig'
    aufbau: 'einspaltig' | 'seitenleiste' | 'datum_links'
    profilTitel: boolean
    kopfFuellung?: string
    seitenleiste?: string
    seitenleisteText?: string
  }
}

/** Beispielinhalt, damit man die fünf Formate schon vor dem eigenen Text ansehen kann. */
export const BEISPIEL_LEBENSLAUF: LebenslaufDokument = {
  kurzprofil:
    'Projektleitung mit Blick für Abläufe und Menschen. Ich bringe Teams, Zahlen und Kundenwünsche so zusammen, dass Termine halten und Ergebnisse messbar bleiben.',
  stationen: [
    {
      von: '2021',
      bis: 'heute',
      rolle: 'Projektleitung',
      arbeitgeber: 'Nordlicht GmbH',
      ort: 'Berlin',
      punkte: ['Fünf Kundenprojekte parallel gesteuert', 'Durchlaufzeit um drei Wochen verkürzt'],
    },
    {
      von: '2018',
      bis: '2021',
      rolle: 'Projektkoordination',
      arbeitgeber: 'Hafenwerk AG',
      ort: 'Hamburg',
      punkte: ['Einführung eines neuen Berichtswesens begleitet'],
    },
  ],
  ausbildung: [{ von: '2014', bis: '2018', abschluss: 'B. A. Wirtschaft', stelle: 'Beispielhochschule', ort: 'Leipzig' }],
  kenntnisse: ['Projektsteuerung', 'Excel', 'Stakeholder', 'Workshops'],
  sprachen: ['Deutsch', 'Englisch'],
}

export const BEISPIEL_NAME = 'Mara Lindner'
export const BEISPIEL_KONTAKT = 'Lindenstraße 12  ·  04109 Leipzig  ·  0341 123456  ·  mara@example.com'

export const VORLAGEN: Record<LebenslaufVorlage, VorlagenStil> = {
  klassisch: {
    name: 'Klassisch',
    beschreibung: 'Navy und Messing, klarer Kopf, ruhige Linien.',
    akzent: '#1b365d',
    word: { schrift: 'Calibri', akzent: '1B365D', kopf: 'links', ueberschrift: 'linie', aufbau: 'einspaltig', profilTitel: false },
  },
  modern: {
    name: 'Studio',
    beschreibung: 'Dunkler Kopf, Petrol und Orange, Kenntnisse als Marken.',
    akzent: '#123c3a',
    word: {
      schrift: 'Calibri',
      akzent: '1F6F6B',
      kopf: 'band',
      ueberschrift: 'versal',
      aufbau: 'einspaltig',
      profilTitel: true,
      kopfFuellung: '123C3A',
    },
  },
  zweispaltig: {
    name: 'Atelier',
    beschreibung: 'Dunkle Seitenleiste, Foto und Kontakt links, Inhalt rechts.',
    akzent: '#143532',
    word: {
      schrift: 'Calibri',
      akzent: 'C9844A',
      kopf: 'links',
      ueberschrift: 'versal',
      aufbau: 'seitenleiste',
      profilTitel: true,
      seitenleiste: '143532',
      seitenleisteText: 'F4EFE6',
    },
  },
  elegant: {
    name: 'Journal',
    beschreibung: 'Serifen, viel Luft, Name und Abschnitte mittig.',
    akzent: '#6b2d3c',
    word: { schrift: 'Cambria', akzent: '6B2D3C', kopf: 'mitte', ueberschrift: 'mittig', aufbau: 'einspaltig', profilTitel: true },
  },
  zeitleiste: {
    name: 'Achse',
    beschreibung: 'Echte Zeitachse links, Daten und Stationen im Fluss.',
    akzent: '#1f4e4b',
    word: { schrift: 'Calibri', akzent: '1F4E4B', kopf: 'links', ueberschrift: 'versal', aufbau: 'datum_links', profilTitel: true },
  },
}
