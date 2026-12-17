import type { LebenslaufVorlage } from '../types'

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
  }
}

export const VORLAGEN: Record<LebenslaufVorlage, VorlagenStil> = {
  klassisch: {
    name: 'Klassisch',
    beschreibung: 'Name in Dunkelblau, Linien unter den Überschriften.',
    akzent: '#1f3864',
    word: { schrift: 'Calibri', akzent: '1F3864', kopf: 'links', ueberschrift: 'linie', aufbau: 'einspaltig', profilTitel: false },
  },
  modern: {
    name: 'Modern',
    beschreibung: 'Kopf als Farbband in Petrol, Überschriften in Großbuchstaben.',
    akzent: '#1f6f6b',
    word: { schrift: 'Calibri', akzent: '1F6F6B', kopf: 'band', ueberschrift: 'versal', aufbau: 'einspaltig', profilTitel: true },
  },
  zweispaltig: {
    name: 'Zwei Spalten',
    beschreibung: 'Kontakt, Kenntnisse und Sprachen in einer Seitenleiste.',
    akzent: '#4f9a95',
    word: { schrift: 'Calibri', akzent: '1F6F6B', kopf: 'links', ueberschrift: 'versal', aufbau: 'seitenleiste', profilTitel: true },
  },
  elegant: {
    name: 'Elegant',
    beschreibung: 'Serifenschrift, Name und Überschriften mittig.',
    akzent: '#7a2e2e',
    word: { schrift: 'Cambria', akzent: '7A2E2E', kopf: 'mitte', ueberschrift: 'mittig', aufbau: 'einspaltig', profilTitel: true },
  },
  zeitleiste: {
    name: 'Zeitleiste',
    beschreibung: 'Daten links in einer eigenen Spalte, schlicht in Grau.',
    akzent: '#444444',
    word: { schrift: 'Calibri', akzent: '444444', kopf: 'links', ueberschrift: 'versal', aufbau: 'datum_links', profilTitel: true },
  },
}
