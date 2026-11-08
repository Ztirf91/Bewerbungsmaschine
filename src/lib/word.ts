// Erzeugt die Word-Datei im Browser. Echte Absätze (keine Textfelder), damit man in Word normal weiterarbeiten kann.
// `docx` wird erst beim Klick geladen (dynamischer Import) – die Bibliothek ist groß und sonst bei jedem Seitenaufruf dabei.

import type { Brief } from './brief'

// Maße in Word-Einheiten: 1 cm ≈ 567 „twips“; Schriftgröße in halben Punkten (22 = 11 pt).
const CM = 567
const SCHRIFT = 'Calibri'
const GROESSE = 22
const BLAU = '1F3864'
const ZEILE = 276 // Zeilenabstand 1,15 (240 = einfach)
const ABSTAND_NACH = 200 // ≈ eine Leerzeile zwischen Absätzen

export async function erzeugeWord(brief: Brief): Promise<Blob> {
  const { AlignmentType, Document, Footer, Packer, Paragraph, TextRun } = await import('docx')

  const absatz = (text: string, extra: { fett?: boolean; vor?: number; nach?: number; rechts?: boolean } = {}) =>
    new Paragraph({
      // Blocksatz für den Brieftext (Wunsch des Nutzers), Datum rechtsbündig
      alignment: extra.rechts ? AlignmentType.RIGHT : AlignmentType.JUSTIFIED,
      spacing: { line: ZEILE, before: extra.vor ?? 0, after: extra.nach ?? ABSTAND_NACH },
      children: [new TextRun({ text, bold: extra.fett })],
    })

  const fusszeile = new Footer({
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ text: brief.fussName, bold: true, color: BLAU })],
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
    styles: { default: { document: { run: { font: SCHRIFT, size: GROESSE } } } },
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
          // Platz für die Unterschrift
          absatz(brief.name, { vor: 1.6 * CM, nach: 0 }),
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
