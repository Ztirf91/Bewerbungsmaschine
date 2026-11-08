// Liest den Text aus einer PDF-Datei – komplett im Browser.
// Die Datei verlässt den Rechner nicht und wird nirgends gespeichert.

/**
 * pdf.js ist groß (~1 MB). Wir laden es erst, wenn wirklich ein PDF ausgewählt wird
 * ("dynamischer Import"), damit der normale Seitenaufruf schnell bleibt.
 */
async function ladePdfJs() {
  const pdfjs = await import('pdfjs-dist')
  // Das eigentliche Auslesen läuft in einem "Worker" (eigener Hintergrund-Thread),
  // damit die Seite währenddessen nicht einfriert. "?url" lässt Vite die Datei-Adresse liefern.
  const { default: workerUrl } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
  return pdfjs
}

/** Gibt den Text aller Seiten zurück. Leerer Text = PDF ist vermutlich eingescannt. */
export async function lesePdfText(datei: File): Promise<string> {
  const pdfjs = await ladePdfJs()
  const daten = new Uint8Array(await datei.arrayBuffer())
  const ladevorgang = pdfjs.getDocument({ data: daten })

  try {
    const dokument = await ladevorgang.promise
    const seiten: string[] = []
    for (let nummer = 1; nummer <= dokument.numPages; nummer++) {
      const seite = await dokument.getPage(nummer)
      const inhalt = await seite.getTextContent()
      let text = ''
      for (const element of inhalt.items) {
        // Es gibt Text-Elemente und reine Strukturmarker; nur die ersten haben "str".
        if ('str' in element) {
          text += element.str + (element.hasEOL ? '\n' : '')
        }
      }
      seiten.push(text)
    }
    return aufraeumen(seiten.join('\n\n'))
  } finally {
    // Speicher freigeben – auch wenn beim Lesen ein Fehler auftrat.
    await ladevorgang.destroy()
  }
}

/** Entfernt überflüssige Leerzeichen und Leerzeilen, die beim Auslesen entstehen. */
function aufraeumen(text: string) {
  return text
    .replace(/[ \t]+\n/g, '\n') // Leerzeichen am Zeilenende
    .replace(/[ \t]{2,}/g, ' ') // mehrfache Leerzeichen
    .replace(/\n{3,}/g, '\n\n') // mehr als eine Leerzeile
    .trim()
}
