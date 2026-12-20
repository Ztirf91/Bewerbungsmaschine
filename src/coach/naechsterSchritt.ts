import type { BildPunkt, Idee, Rueckmeldung } from '../types'
import { giltAlsGesichert } from './bild'
import { gruppiereIdeen } from './ideen'
import { pfadStand, pruefGrund } from './pfade'

export interface NaechsterSchritt {
  /** Wie weit die Person ist: 1 bis 5. Füllt die Fortschrittsleiste. */
  stufe: number
  titel: string
  text: string
  knopf: string
  /** Abschnitt auf der Coach-Seite (id) oder ein Pfad in der App, der mit „/“ beginnt. */
  ziel: string
}

export const STUFEN = ['Kennenlernen', 'Bild schärfen', 'Richtungen finden', 'Festlegen', 'Losgehen'] as const

/**
 * Der eine nächste Schritt. Die Reihenfolge folgt dem Weg durch den Coach:
 * erst sprechen, dann das Bild bestätigen, dann Richtungen, dann festlegen, dann suchen und prüfen.
 */
export function naechsterSchritt(
  nachrichten: number,
  punkte: BildPunkt[],
  ideen: Idee[],
  rueckmeldungen: Rueckmeldung[],
): NaechsterSchritt {
  const gruppen = gruppiereIdeen(ideen)
  const offen = punkte.filter((punkt) => punkt.urteil === 'offen' && punkt.art === 'vermutung').length
  const gesichert = punkte.filter(giltAlsGesichert).length

  const faellig = gruppen.pfade.find((pfad) => pruefGrund(pfad, rueckmeldungen))
  if (faellig) {
    return {
      stufe: 5,
      titel: `Zeit, den Pfad „${faellig.titel}“ anzusehen`,
      text: 'Es gibt neue Rückmeldungen oder das Prüfdatum ist erreicht. Trägt deine Annahme noch?',
      knopf: 'Pfad prüfen',
      ziel: 'pfade',
    }
  }

  if (offen > 0) {
    return {
      stufe: 2,
      titel: offen === 1 ? 'Eine Vermutung wartet auf dein Urteil' : `${offen} Vermutungen warten auf dein Urteil`,
      text: 'Der Coach hat etwas über dich vermutet. Sag, was stimmt und was nicht. Nur Bestätigtes zählt später.',
      knopf: 'Zum Bild von dir',
      ziel: 'du',
    }
  }

  if (gesichert < 4 && ideen.length === 0) {
    return {
      stufe: 1,
      titel: nachrichten === 0 ? 'Fang mit einem Gespräch an' : 'Sprich weiter mit dem Coach',
      text:
        nachrichten === 0
          ? 'Erzähl dem Coach, wo du stehst und was dich beschäftigt. Daraus entsteht nach und nach ein Bild von dir.'
          : 'Das Bild von dir ist noch dünn. Ein paar Antworten mehr, dann lassen sich Richtungen vorschlagen.',
      knopf: 'Zum Gespräch',
      ziel: 'gespraech',
    }
  }

  if (gruppen.erforschen.length === 0 && gruppen.vorschlag.length === 0) {
    return {
      stufe: 3,
      titel: 'Lass dir Richtungen vorschlagen',
      text: 'Das Bild reicht für erste Vorschläge: Richtungen, die zu dir passen und gebraucht werden, jede mit ihrer Strecke.',
      knopf: 'Zu den Zielen',
      ziel: 'ziele',
    }
  }

  if (gruppen.erforschen.length === 0) {
    return {
      stufe: 3,
      titel: 'Wähl aus, was du genauer ansehen willst',
      text: 'Es liegen Vorschläge da. Hake an, was dich reizt. Das wandert in deinen Zielpool.',
      knopf: 'Zu den Vorschlägen',
      ziel: 'ziele',
    }
  }

  if (gruppen.pfade.length === 0) {
    return {
      stufe: 4,
      titel: 'Leg dich auf einen Pfad fest',
      text: 'Im Zielpool liegt etwas. Such dir aus, womit du ernst machst. Ein Pfad reicht, drei sind ein guter Richtwert.',
      knopf: 'Pfad festlegen',
      ziel: 'pfade',
    }
  }

  const unfertig = gruppen.pfade.find((pfad) => !pfad.hypothese.trim() || !pfad.test.trim() || !pfad.abbruch.trim())
  if (unfertig) {
    return {
      stufe: 4,
      titel: `Mach „${unfertig.titel}“ prüfbar`,
      text: 'Schreib auf, warum du glaubst, dass der Pfad passt, wie du das günstig testest und woran du merkst, dass er nicht trägt.',
      knopf: 'Zum Pfad',
      ziel: 'pfade',
    }
  }

  const haupt = gruppen.pfade[0]!
  if (pfadStand(haupt, rueckmeldungen).bewerbungen === 0) {
    return {
      stufe: 5,
      titel: `Such Stellen für „${haupt.titel}“`,
      text: 'Der Pfad steht. Jetzt zeigt der Markt, ob deine Annahme trägt: Stellen suchen, bewerben, Rückmeldungen sammeln.',
      knopf: 'Zur Stellensuche',
      ziel: `/stellensuche?pfad=${haupt.id}`,
    }
  }

  return {
    stufe: 5,
    titel: 'Du bist unterwegs',
    text: 'Deine Pfade laufen. Sprich mit dem Coach, wenn sich etwas ändert: eine Absage, ein Gespräch, ein neuer Gedanke.',
    knopf: 'Zum Gespräch',
    ziel: 'gespraech',
  }
}
