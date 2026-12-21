// Erzeugt die Word-Datei im Browser. Echte Absätze (keine Textfelder), damit man in Word normal weiterarbeiten kann.
// `docx` wird erst beim Klick geladen (dynamischer Import) – die Bibliothek ist groß und sonst bei jedem Seitenaufruf dabei.

import type { Brief } from './brief'
import { unterschriftGroesse, type UnterschriftBild } from './unterschrift'

// Maße in Word-Einheiten: 1 cm ≈ 567 „twips“; Schriftgröße in halben Punkten (22 = 11 pt).
const CM = 567
const GROESSE = 22
const ZEILE = 276 // Zeilenabstand 1,15 (240 = einfach)
const ABSTAND_NACH = 200 // ≈ eine Leerzeile zwischen Absätzen

export async function erzeugeWord(brief: Brief, unterschrift: UnterschriftBild | null = null): Promise<Blob> {
  const { AlignmentType, BorderStyle, Document, Footer, ImageRun, Packer, Paragraph, TextRun } = await import('docx')

  // Ohne Unterschrift: Leerraum zum Unterschreiben von Hand. Mit: das Bild in einer eigenen Zeile.
  const PX_JE_CM = 96 / 2.54 // docx rechnet Bildgrößen in Pixeln bei 96 dpi
  const unterschriftZeilen = unterschrift
    ? (() => {
        const { breiteCm, hoeheCm } = unterschriftGroesse(unterschrift.breite, unterschrift.hoehe)
        return [
          new Paragraph({
            spacing: { before: 0.15 * CM, after: 0 },
            children: [
              new ImageRun({
                type: 'png',
                data: unterschrift.daten,
                transformation: { width: Math.round(breiteCm * PX_JE_CM), height: Math.round(hoeheCm * PX_JE_CM) },
                altText: { name: 'Unterschrift', description: `Unterschrift von ${brief.name}`, title: 'Unterschrift' },
              }),
            ],
          }),
        ]
      })()
    : []

  const absatz = (text: string, extra: { fett?: boolean; vor?: number; nach?: number; rechts?: boolean } = {}) =>
    new Paragraph({
      // Blocksatz für den Brieftext (Wunsch des Nutzers), Datum rechtsbündig
      alignment: extra.rechts ? AlignmentType.RIGHT : AlignmentType.JUSTIFIED,
      spacing: { line: ZEILE, before: extra.vor ?? 0, after: extra.nach ?? ABSTAND_NACH },
      children: [new TextRun({ text, bold: extra.fett })],
    })

  // Farbe und Schrift kommen vom Lebenslauf, damit beide Dateien zusammenpassen.
  const akzent = brief.gestaltung.akzent.replace('#', '').toUpperCase()
  const fusszeile = new Footer({
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        border: { top: { style: BorderStyle.SINGLE, size: 6, color: akzent, space: 6 } },
        children: [new TextRun({ text: brief.fussName, bold: true, color: akzent })],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ text: brief.fussKontakt, size: 20 })],
      }),
    ],
  })

  const dokument = new Document({
    creator: brief.name || 'Bewerbungsmaschine',
    title: brief.betreff,
    styles: { default: { document: { run: { font: brief.gestaltung.schrift, size: GROESSE } } } },
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 }, // A4 hochkant
            margin: { top: 2.5 * CM, bottom: 2.5 * CM, left: 2.5 * CM, right: 2.5 * CM, footer: 1.2 * CM },
          },
        },
        footers: { default: fusszeile },
        children: [
          absatz(brief.datum, { rechts: true, nach: 0 }),
          absatz(brief.betreff, { fett: true, vor: 3 * CM }),
          absatz(brief.anrede),
          ...brief.absaetze.map((a) => absatz(a)),
          absatz(brief.schlusssatz),
          absatz(brief.grussformel, { nach: 0 }),
          ...unterschriftZeilen,
          // Mit Bild direkt darunter, sonst Platz für die Unterschrift von Hand
          absatz(brief.name, { vor: unterschrift ? 0.1 * CM : 1.6 * CM, nach: 0 }),
        ],
      },
    ],
  })

  return Packer.toBlob(dokument)
}

/** Lässt den Browser eine Datei „herunterladen“, ohne sie irgendwo hochzuladen. */
export function speichereDatei(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  // kurz warten, damit der Download startet, dann den Speicher freigeben
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
