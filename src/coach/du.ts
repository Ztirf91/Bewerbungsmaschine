import type { DuEingabe, Geld, Zeit } from '../types'
import { GELD_WERTE, ZEIT_WERTE } from '../types'

/** Darüber wird der Text nicht an n8n geschickt. Sonst wird ein langer Lebenslauf teuer. */
export const ERFAHRUNG_MAX = 12_000

/** Darunter hat die Strecke keinen Anfang, den die KI prüfen kann. */
export const ERFAHRUNG_MIN = 40

export function leereDu(): DuEingabe {
  return {
    erfahrung: '',
    ort: '',
    zeit: '',
    geld: '',
    menschen: '',
    nicht_verhandelbar: '',
    alltag: '',
    nicht_mehr: '',
    wem_zuliebe: '',
  }
}

function istZeit(wert: unknown): wert is Zeit {
  return typeof wert === 'string' && (ZEIT_WERTE as readonly string[]).includes(wert)
}

function istGeld(wert: unknown): wert is Geld {
  return typeof wert === 'string' && (GELD_WERTE as readonly string[]).includes(wert)
}

/** Macht aus dem JSON der Datenbank wieder eine vollständige Eingabe. Fehlende Felder bleiben leer. */
export function alsDuEingabe(wert: unknown): DuEingabe {
  const basis = leereDu()
  if (typeof wert !== 'object' || wert === null) return basis
  const roh = wert as Record<string, unknown>
  const texte = ['erfahrung', 'ort', 'menschen', 'nicht_verhandelbar', 'alltag', 'nicht_mehr', 'wem_zuliebe'] as const
  for (const feld of texte) {
    if (typeof roh[feld] === 'string') basis[feld] = roh[feld]
  }
  if (istZeit(roh.zeit)) basis.zeit = roh.zeit
  if (istGeld(roh.geld)) basis.geld = roh.geld
  return basis
}

/** Der Rahmen ohne den langen Erfahrungstext, der getrennt mitgeschickt wird. */
export function ohneErfahrung(eingabe: DuEingabe): Omit<DuEingabe, 'erfahrung'> {
  return {
    ort: eingabe.ort,
    zeit: eingabe.zeit,
    geld: eingabe.geld,
    menschen: eingabe.menschen,
    nicht_verhandelbar: eingabe.nicht_verhandelbar,
    alltag: eingabe.alltag,
    nicht_mehr: eingabe.nicht_mehr,
    wem_zuliebe: eingabe.wem_zuliebe,
  }
}

export function gleicheEingabe(a: DuEingabe, b: DuEingabe): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

/** Schneidet überlangen Text ab. Die Datei selbst wird nirgends gespeichert, nur dieser Text. */
export function kuerzeErfahrung(text: string): { text: string; gekuerzt: boolean } {
  const sauber = text.trim()
  if (sauber.length <= ERFAHRUNG_MAX) return { text: sauber, gekuerzt: false }
  return { text: sauber.slice(0, ERFAHRUNG_MAX).trim(), gekuerzt: true }
}
