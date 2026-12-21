import type { Paragraph, Table } from 'docx'
import type { LebenslaufDokument } from '../types'
import { zeitraum } from './lebenslauf'
import { VORLAGEN } from './lebenslaufVorlagen'

const CM = 567
const SEITENLEISTE = 5.6 * CM
const DATUMSSPALTE = 3.2 * CM

type Block = Paragraph | Table

interface TextArt {
  fett?: boolean
  farbe?: string
  groesse?: number
  versal?: boolean
  kursiv?: boolean
  mitte?: boolean
  vor?: number
  nach?: number
}

/**
 * Word-Datei mit echten Absätzen und schlichten Tabellen, damit man sie in Word weiterbearbeiten kann.
 * Die Vorlage bestimmt Schrift, Farbe, Kopf, Überschriften und Aufbau (siehe lebenslaufVorlagen.ts).
 */
export async function erzeugeLebenslaufWord(
  name: string,
  kontakt: string,
  dokument: LebenslaufDokument,
  foto: Uint8Array | null = null,
): Promise<Blob> {
  const { AlignmentType, BorderStyle, Document, ImageRun, Packer, Paragraph, ShadingType, Table, TableCell, TableRow, TextRun, WidthType } =
    await import('docx')

  const grund = VORLAGEN[dokument.vorlage ?? 'klassisch'].word
  // Selbst gewählte Farbe ersetzt die Hauptfarbe des Formats: Kopfband und Seitenleiste, sonst Name und Überschriften.
  // In der Seitenleiste bleibt der Akzent (Messington) stehen, er ist dort die Zweitfarbe.
  const eigene = dokument.farbe?.replace('#', '').toUpperCase()
  const stil = !eigene
    ? grund
    : {
        ...grund,
        akzent: grund.seitenleiste ? grund.akzent : eigene,
        kopfFuellung: grund.kopfFuellung ? eigene : undefined,
        seitenleiste: grund.seitenleiste ? eigene : undefined,
      }
  const seitenleisteFarbe = stil.seitenleisteText ?? '165451'
  const inhalt = 17 * CM
  const ohneRand = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }
  const raender = { top: ohneRand, bottom: ohneRand, left: ohneRand, right: ohneRand }

  const absatz = (text: string, art: TextArt = {}) =>
    new Paragraph({
      alignment: art.mitte ? AlignmentType.CENTER : undefined,
      spacing: { before: art.vor ?? 0, after: art.nach ?? 80 },
      children: [
        new TextRun({
          text,
          bold: art.fett,
          italics: art.kursiv,
          allCaps: art.versal,
          color: art.farbe,
          size: art.groesse,
          font: stil.schrift,
        }),
      ],
    })

  const ueberschrift = (text: string, erste = false) => {
    if (stil.ueberschrift === 'mittig') {
      return new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: erste ? 120 : 240, after: 100 },
        border: { top: { style: BorderStyle.SINGLE, size: 4, color: 'D6C4B5', space: 4 } },
        children: [new TextRun({ text, smallCaps: true, color: stil.akzent, size: 25, font: stil.schrift, characterSpacing: 30 })],
      })
    }
    const versal = stil.ueberschrift === 'versal'
    return new Paragraph({
      spacing: { before: erste ? 0 : 240, after: 80 },
      border: { bottom: { style: BorderStyle.SINGLE, size: versal ? 4 : 6, color: versal ? 'BBBBBB' : stil.akzent, space: 1 } },
      children: [
        new TextRun({
          text,
          bold: true,
          allCaps: versal,
          color: stil.akzent,
          size: versal ? 21 : 24,
          font: stil.schrift,
          characterSpacing: versal ? 30 : undefined,
        }),
      ],
    })
  }

  const zelle = (breite: number, kinder: Block[], fuellung?: string) =>
    new TableCell({
      width: { size: breite, type: WidthType.DXA },
      borders: raender,
      shading: fuellung ? { fill: fuellung, type: ShadingType.CLEAR, color: 'auto' } : undefined,
      margins: fuellung ? { top: 240, bottom: 240, left: 200, right: 200 } : undefined,
      // Word verlangt am Ende einer Zelle einen Absatz.
      children: kinder.length > 0 && kinder[kinder.length - 1] instanceof Paragraph ? kinder : [...kinder, absatz('', { nach: 0 })],
    })

  const tabelle = (spalten: number[], zellen: ReturnType<typeof zelle>[]) =>
    new Table({
      width: { size: spalten.reduce((summe, wert) => summe + wert, 0), type: WidthType.DXA },
      columnWidths: spalten,
      rows: [new TableRow({ cantSplit: true, children: zellen })],
    })

  const station = (titel: string, datum: string, ort: string, punkte: string[], breite: number): Block[] => {
    const unten = [
      ...(ort ? [absatz(ort, { groesse: 20, nach: 40 })] : []),
      ...punkte.map((punkt) => absatz(`• ${punkt}`, { nach: 40 })),
    ]
    if (stil.aufbau === 'datum_links') {
      return [
        tabelle(
          [DATUMSSPALTE, breite - DATUMSSPALTE],
          [
            zelle(DATUMSSPALTE, [absatz(datum, { groesse: 20, farbe: '666666', nach: 0 })]),
            zelle(breite - DATUMSSPALTE, [absatz(titel, { fett: true, nach: 20 }), ...unten]),
          ],
        ),
        absatz('', { nach: 40 }),
      ]
    }
    const datumsBreite = 4.2 * CM
    return [
      tabelle(
        [breite - datumsBreite, datumsBreite],
        [
          zelle(breite - datumsBreite, [absatz(titel, { fett: true, nach: 0 })]),
          zelle(datumsBreite, [
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              spacing: { after: 0 },
              children: [new TextRun({ text: datum, size: 20, font: stil.schrift })],
            }),
          ]),
        ],
      ),
      ...unten,
    ]
  }

  const profil = (erste: boolean): Block[] => {
    if (!dokument.kurzprofil) return []
    const text = absatz(dokument.kurzprofil, {
      groesse: 21,
      nach: 160,
      mitte: stil.ueberschrift === 'mittig',
      kursiv: stil.ueberschrift === 'mittig',
    })
    return stil.profilTitel ? [ueberschrift('Profil', erste), text] : [text]
  }

  const werdegang = (breite: number): Block[] => {
    const bloecke: Block[] = []
    if (dokument.stationen.length > 0) {
      bloecke.push(ueberschrift('Berufserfahrung'))
      for (const s of dokument.stationen) {
        bloecke.push(...station([s.rolle, s.arbeitgeber].filter(Boolean).join(', '), zeitraum(s.von, s.bis), s.ort, s.punkte, breite))
      }
    }
    if (dokument.ausbildung.length > 0) {
      bloecke.push(ueberschrift('Ausbildung'))
      for (const a of dokument.ausbildung) {
        bloecke.push(...station([a.abschluss, a.stelle].filter(Boolean).join(', '), zeitraum(a.von, a.bis), a.ort, [], breite))
      }
    }
    return bloecke
  }

  const PX = 96 / 2.54
  const fotoAbsatz = (lage: 'links' | 'mitte' | 'rechts' = 'rechts') =>
    foto
      ? new Paragraph({
          alignment: lage === 'mitte' ? AlignmentType.CENTER : lage === 'links' ? AlignmentType.LEFT : AlignmentType.RIGHT,
          spacing: { after: 80 },
          children: [
            new ImageRun({
              type: 'jpg',
              data: foto,
              transformation: { width: Math.round(2.8 * PX), height: Math.round(2.8 * PX) },
              altText: { name: 'Profilfoto', description: `Profilfoto von ${name || 'Lebenslauf'}`, title: 'Profilfoto' },
            }),
          ],
        })
      : null

  const kinder: Block[] = []

  if (stil.aufbau === 'seitenleiste') {
    const kontaktZeilen = kontakt
      .split('·')
      .map((teil) => teil.trim())
      .filter(Boolean)
    const liste = (titel: string, eintraege: string[]) =>
      eintraege.length === 0
        ? []
        : [
            absatz(titel, { fett: true, versal: true, farbe: stil.akzent, groesse: 18, vor: 200, nach: 60 }),
            ...eintraege.map((eintrag) => absatz(eintrag, { groesse: 20, farbe: seitenleisteFarbe, nach: 40 })),
          ]
    const haupt = inhalt - SEITENLEISTE
    kinder.push(
      tabelle(
        [SEITENLEISTE, haupt],
        [
          zelle(
            SEITENLEISTE,
            [
              ...(fotoAbsatz('links') ? [fotoAbsatz('links')!] : []),
              absatz('LEBENSLAUF', { fett: true, farbe: stil.akzent, groesse: 16, nach: 60 }),
              absatz(name || 'Lebenslauf', { fett: true, farbe: seitenleisteFarbe, groesse: 34, nach: 120 }),
              ...kontaktZeilen.map((zeile) => absatz(zeile, { groesse: 19, farbe: seitenleisteFarbe, nach: 40 })),
              ...liste('Kenntnisse', dokument.kenntnisse),
              ...liste('Sprachen', dokument.sprachen),
            ],
            stil.seitenleiste ?? '143532',
          ),
          zelle(haupt, [...profil(true), ...werdegang(haupt - 400)]),
        ],
      ),
    )
  } else {
    if (stil.kopf === 'band') {
      const kopfFarbe = stil.kopfFuellung ?? stil.akzent
      const text = [
        absatz('LEBENSLAUF', { fett: true, farbe: 'E8792B', groesse: 16, nach: 40 }),
        absatz(name || 'Lebenslauf', { fett: true, farbe: 'FFFFFF', groesse: 48, nach: 40 }),
        ...(kontakt ? [absatz(kontakt, { farbe: 'C9DDD9', groesse: 20, nach: 0 })] : []),
      ]
      kinder.push(
        foto
          ? tabelle(
              [inhalt - 3.4 * CM, 3.4 * CM],
              [zelle(inhalt - 3.4 * CM, text, kopfFarbe), zelle(3.4 * CM, [fotoAbsatz()!], kopfFarbe)],
            )
          : tabelle([inhalt], [zelle(inhalt, text, kopfFarbe)]),
        absatz('', { nach: 60 }),
      )
    } else {
      const mitte = stil.kopf === 'mitte'
      if (foto && mitte) kinder.push(fotoAbsatz('mitte')!)
      if (foto && !mitte) {
        kinder.push(
          tabelle(
            [inhalt - 3.4 * CM, 3.4 * CM],
            [
              zelle(inhalt - 3.4 * CM, [
                absatz(name || 'Lebenslauf', { fett: true, farbe: stil.akzent, groesse: 36, nach: 40 }),
                ...(kontakt ? [absatz(kontakt, { groesse: 20, nach: 0 })] : []),
              ]),
              zelle(3.4 * CM, [fotoAbsatz()!]),
            ],
          ),
        )
      } else {
        kinder.push(absatz(name || 'Lebenslauf', { fett: !mitte, farbe: stil.akzent, groesse: mitte ? 44 : 36, mitte, nach: 40 }))
        if (kontakt) kinder.push(absatz(kontakt, { groesse: 20, mitte, nach: 120 }))
      }
    }
    kinder.push(...profil(false), ...werdegang(inhalt))
    if (dokument.kenntnisse.length > 0) kinder.push(ueberschrift('Kenntnisse'), absatz(dokument.kenntnisse.join('  ·  ')))
    if (dokument.sprachen.length > 0) kinder.push(ueberschrift('Sprachen'), absatz(dokument.sprachen.join('  ·  ')))
  }

  const datei = new Document({
    creator: name || 'Bewerbungsmaschine',
    title: `Lebenslauf ${name}`.trim(),
    styles: { default: { document: { run: { font: stil.schrift, size: 22 } } } },
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: 1.7 * CM, bottom: 1.7 * CM, left: 1.8 * CM, right: 1.8 * CM },
          },
        },
        children: kinder,
      },
    ],
  })

  return Packer.toBlob(datei)
}
