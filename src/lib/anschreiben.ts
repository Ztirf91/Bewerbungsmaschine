import type { AnschreibenTeile } from '../types'

export const LEERE_TEILE: AnschreibenTeile = {
  betreff: '',
  anrede: '',
  haupttext: '',
  schlusssatz: '',
  grussformel: '',
  absender_name: '',
}

/** Setzt den Gesamttext zusammen – genauso wie die Edge Function, damit `anschreiben` und `anschreiben_json` zusammenpassen. */
export function setzeZusammen(t: AnschreibenTeile): string {
  return [t.betreff, t.anrede, t.haupttext, t.schlusssatz, `${t.grussformel}\n${t.absender_name}`].join('\n\n')
}

export function zaehleWoerter(text: string): number {
  const sauber = text.trim()
  return sauber === '' ? 0 : sauber.split(/\s+/).length
}

/**
 * Geht bei jedem Anschreiben-Aufruf an die KI mit. Steht als Schreibregel, nicht als Inhalt des Briefs.
 * Der Prompt in der Edge Function enthält dieselbe Regel (n8n/anschreiben.md, supabase/functions/_shared/anschreiben.ts).
 */
export const SCHREIBREGEL =
  'Schreibregel, nicht zitieren und nicht in den Brief schreiben: Der Brief muss klingen, als hätte ihn die Person selbst geschrieben. Kein Werbeton, keine Floskel, keine Begeisterung ohne einen konkreten Beleg aus dem Lebenslauf. Keine Gedankenstriche, keine Ausrufezeichen, kein „nicht nur … sondern auch“, kein „genau hier“, kein „hiermit bewerbe ich mich“, kein „mit großem Interesse“, kein „würde mich freuen“. Kurze, ungleiche Sätze. Eine Sache pro Satz. Nenne Arbeitgeber, Aufgabe und Ergebnis. Was nicht im Lebenslauf steht, weglassen.'

// Prüfung im Browser, damit auch Änderungen von Hand sofort auffallen.
// Dieselbe Art Treffer soll der Slop-Check in der Edge Function verwerfen und neu schreiben.
const FLOSKELN = [
  'mit großem interesse', 'hiermit bewerbe', 'hiermit möchte', 'mit großer begeisterung', 'begeister',
  'leidenschaft', 'brenne für', 'herzblut', 'wertvollen beitrag', 'mehrwert', 'synergie', 'dynamisch',
  'spannend', 'herausforderung', 'teamfähig', 'teamplayer', 'belastbar', 'lösungsorientiert', 'proaktiv',
  'motiviert', 'hohe motivation', 'kommunikationsstärke', 'ausgeprägt', 'eigenmotivation', 'ich bin überzeugt',
  'ich bin mir sicher', 'ich bin zuverlässig', 'ich bin flexibel', 'ich bin pünktlich', 'offen für neues',
  'leider', 'obwohl ich noch', 'trotz fehlender', 'zeichnet sich', 'ganzheitlich', 'maßgeschneidert', 'nahtlos',
  'schnelllebig', 'heutigen zeit', 'umfangreiche erfahrung', 'zahlreiche projekte', 'jederzeit gerne',
  'würde mich sehr freuen', 'würde mich freuen', 'frischen wind', 'ich persönlich', 'von a bis z',
  'unternehmenskultur', 'genau hier', 'genau das', 'nicht nur', 'sondern auch',
  'sofort angesprochen', 'teil ihres teams', 'es wäre mir eine freude', 'positive rückmeldung',
  'in einer welt', 'heutzutage', 'nicht zuletzt', 'darüber hinaus', 'zusammenfassend', 'abschließend',
  'passgenau', 'punktgenau', 'fundierte', 'umfassende erfahrung', 'langjährige erfahrung',
  'zeichne mich', 'bereichern', 'auf augenhöhe', 'den unterschied',
]

/** Findet Floskeln, Gedankenstriche, Ausrufezeichen und gleiche Satzanfänge hintereinander. */
export function findeFloskeln(t: AnschreibenTeile): string[] {
  const text = [t.anrede, t.haupttext, t.schlusssatz].join(' ').toLowerCase()
  const treffer = FLOSKELN.filter((f) => text.includes(f)).map((f) => `„${f}“`)
  if (/[–—]/.test(text)) treffer.push('Gedankenstrich (– oder —)')
  if (text.includes('!')) treffer.push('Ausrufezeichen')

  const anfaenge = t.haupttext
    .split(/(?<=[.?!])\s+/)
    .map((satz) => (satz.trim().split(/\s+/)[0] ?? '').toLowerCase().replace(/[^a-zäöüß]/g, ''))
  for (let i = 1; i < anfaenge.length; i++) {
    if (anfaenge[i] && anfaenge[i] === anfaenge[i - 1]) {
      const hinweis = `zwei Sätze nacheinander beginnen mit „${anfaenge[i]}“`
      if (!treffer.includes(hinweis)) treffer.push(hinweis)
    }
  }
  let ichFolge = 0
  for (const anfang of anfaenge) {
    if (anfang === 'ich') {
      ichFolge += 1
      if (ichFolge === 3) treffer.push('drei Sätze nacheinander beginnen mit „Ich“')
    } else {
      ichFolge = 0
    }
  }
  return treffer
}
