// Bereitet ein Unterschrift-Bild im Browser auf, bevor es gespeichert wird:
// Papierhintergrund wird durchsichtig, die Tinte einheitlich dunkel, der leere Rand abgeschnitten.
// So reicht ein Handyfoto der Unterschrift auf weißem Papier – ohne Bildbearbeitung.
// Alles passiert mit einem <canvas> direkt im Browser; das Originalfoto wird nicht hochgeladen.

const MAX_KANTE = 900 // Pixel – reicht für den Druck in ca. 6 cm Breite
const TINTE = [24, 32, 48] // dunkles Blauschwarz wie ein Kugelschreiber

export class UnterschriftFehler extends Error {}

export async function bereiteUnterschriftVor(datei: File): Promise<Blob> {
  if (!datei.type.startsWith('image/')) {
    throw new UnterschriftFehler('Bitte ein Bild auswählen (PNG oder JPG).')
  }
  const bild = await createImageBitmap(datei)
  const faktor = Math.min(1, MAX_KANTE / Math.max(bild.width, bild.height))
  const breite = Math.max(1, Math.round(bild.width * faktor))
  const hoehe = Math.max(1, Math.round(bild.height * faktor))

  const leinwand = document.createElement('canvas')
  leinwand.width = breite
  leinwand.height = hoehe
  const ctx = leinwand.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new UnterschriftFehler('Dein Browser kann das Bild nicht bearbeiten.')
  ctx.drawImage(bild, 0, 0, breite, hoehe)
  bild.close()

  const pixel = ctx.getImageData(0, 0, breite, hoehe)
  const d = pixel.data
  const anzahl = breite * hoehe

  // Helligkeit jedes Pixels (0 = schwarz, 255 = weiß)
  const hell = new Float32Array(anzahl)
  let durchsichtig = 0
  for (let i = 0; i < anzahl; i++) {
    hell[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]
    if (d[i * 4 + 3] < 250) durchsichtig++
  }

  // Hat das Bild schon einen durchsichtigen Hintergrund, nehmen wir dessen Transparenz.
  // Sonst schätzen wir die Papierfarbe (das hellste Zehntel) und blenden alles aus, was ähnlich hell ist.
  const schonFreigestellt = durchsichtig > anzahl * 0.3
  let papier = 255
  if (!schonFreigestellt) {
    const sortiert = Array.from(hell).sort((a, b) => a - b)
    papier = sortiert[Math.floor(anzahl * 0.9)]
  }

  for (let i = 0; i < anzahl; i++) {
    const original = d[i * 4 + 3] / 255
    // weicher Übergang: ab 25 Stufen dunkler als das Papier beginnt die Tinte, ab 85 ist sie voll deckend
    const deckung = schonFreigestellt ? 1 : Math.min(1, Math.max(0, (papier - 25 - hell[i]) / 60))
    d[i * 4] = TINTE[0]
    d[i * 4 + 1] = TINTE[1]
    d[i * 4 + 2] = TINTE[2]
    d[i * 4 + 3] = Math.round(255 * original * deckung)
  }

  // Leeren Rand abschneiden (mit etwas Luft)
  let links = breite, rechts = -1, oben = hoehe, unten = -1
  for (let y = 0; y < hoehe; y++) {
    for (let x = 0; x < breite; x++) {
      if (d[(y * breite + x) * 4 + 3] > 40) {
        if (x < links) links = x
        if (x > rechts) rechts = x
        if (y < oben) oben = y
        if (y > unten) unten = y
      }
    }
  }
  if (rechts < 0 || (rechts - links) < 10 || (unten - oben) < 5) {
    throw new UnterschriftFehler(
      'Auf dem Bild wurde keine Unterschrift erkannt. Am besten mit dunklem Stift auf weißem Papier unterschreiben und gerade von oben fotografieren.',
    )
  }
  const rand = Math.round(Math.max(rechts - links, unten - oben) * 0.04)
  links = Math.max(0, links - rand)
  oben = Math.max(0, oben - rand)
  rechts = Math.min(breite - 1, rechts + rand)
  unten = Math.min(hoehe - 1, unten + rand)

  ctx.putImageData(pixel, 0, 0)
  const zuschnitt = document.createElement('canvas')
  zuschnitt.width = rechts - links + 1
  zuschnitt.height = unten - oben + 1
  zuschnitt.getContext('2d')!.drawImage(leinwand, links, oben, zuschnitt.width, zuschnitt.height, 0, 0, zuschnitt.width, zuschnitt.height)

  return new Promise((fertig, fehler) =>
    zuschnitt.toBlob((blob) => (blob ? fertig(blob) : fehler(new UnterschriftFehler('Das Bild konnte nicht umgewandelt werden.'))), 'image/png'),
  )
}

/**
 * Macht aus einer gezeichneten Unterschrift (Zeichenfläche mit durchsichtigem Grund) das Bild zum Speichern:
 * leerer Rand weg, längste Kante höchstens MAX_KANTE. Die Farbe der Tinte bleibt, wie sie gezeichnet wurde.
 */
export async function zeichnungAlsBild(leinwand: HTMLCanvasElement): Promise<Blob> {
  const ctx = leinwand.getContext('2d')
  if (!ctx) throw new UnterschriftFehler('Dein Browser kann die Zeichnung nicht lesen.')
  const { width: breite, height: hoehe } = leinwand
  const d = ctx.getImageData(0, 0, breite, hoehe).data
  let links = breite, rechts = -1, oben = hoehe, unten = -1
  for (let y = 0; y < hoehe; y++) {
    for (let x = 0; x < breite; x++) {
      if (d[(y * breite + x) * 4 + 3] > 20) {
        if (x < links) links = x
        if (x > rechts) rechts = x
        if (y < oben) oben = y
        if (y > unten) unten = y
      }
    }
  }
  if (rechts < 0 || rechts - links < 30 || unten - oben < 12) {
    throw new UnterschriftFehler('Das ist noch zu wenig für eine Unterschrift. Bitte unterschreib einmal ganz im Feld.')
  }
  const rand = Math.round(Math.max(rechts - links, unten - oben) * 0.04)
  links = Math.max(0, links - rand)
  oben = Math.max(0, oben - rand)
  rechts = Math.min(breite - 1, rechts + rand)
  unten = Math.min(hoehe - 1, unten + rand)
  const b = rechts - links + 1
  const h = unten - oben + 1
  const faktor = Math.min(1, MAX_KANTE / Math.max(b, h))
  const zuschnitt = document.createElement('canvas')
  zuschnitt.width = Math.max(1, Math.round(b * faktor))
  zuschnitt.height = Math.max(1, Math.round(h * faktor))
  const ziel = zuschnitt.getContext('2d')
  if (!ziel) throw new UnterschriftFehler('Dein Browser kann die Zeichnung nicht umwandeln.')
  ziel.imageSmoothingQuality = 'high'
  ziel.drawImage(leinwand, links, oben, b, h, 0, 0, zuschnitt.width, zuschnitt.height)
  return new Promise((fertig, fehler) =>
    zuschnitt.toBlob((blob) => (blob ? fertig(blob) : fehler(new UnterschriftFehler('Die Zeichnung konnte nicht umgewandelt werden.'))), 'image/png'),
  )
}

/** Das gespeicherte Bild mit Maßen – für Word (braucht die Rohdaten) und die Druckansicht (braucht eine URL). */
export interface UnterschriftBild {
  daten: ArrayBuffer
  breite: number
  hoehe: number
}

export async function leseUnterschrift(bild: Blob): Promise<UnterschriftBild> {
  const bitmap = await createImageBitmap(bild)
  const ergebnis = { daten: await bild.arrayBuffer(), breite: bitmap.width, hoehe: bitmap.height }
  bitmap.close()
  return ergebnis
}

/** Größe im Brief: 1,5 cm hoch, höchstens 6 cm breit (Seitenverhältnis bleibt). Ergebnis in cm. */
export function unterschriftGroesse(breite: number, hoehe: number) {
  const zielHoehe = 1.5
  const maxBreite = 6
  let h = zielHoehe
  let b = (breite / hoehe) * h
  if (b > maxBreite) {
    b = maxBreite
    h = (hoehe / breite) * b
  }
  return { breiteCm: b, hoeheCm: h }
}
