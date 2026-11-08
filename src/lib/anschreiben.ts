import type { AnschreibenTeile } from '../types'

export const LEERE_TEILE: AnschreibenTeile = {
  betreff: '',
  anrede: '',
  haupttext: '',
  schlusssatz: '',
  grussformel: '',
  absender_name: '',
}

/** Setzt den Gesamttext zusammen – genauso wie n8n, damit `anschreiben` und `anschreiben_json` zusammenpassen. */
export function setzeZusammen(t: AnschreibenTeile): string {
  return [t.betreff, t.anrede, t.haupttext, t.schlusssatz, `${t.grussformel}\n${t.absender_name}`].join('\n\n')
}

export function zaehleWoerter(text: string): number {
  const sauber = text.trim()
  return sauber === '' ? 0 : sauber.split(/\s+/).length
}

// Gleiche Liste wie der „Slop-Check“ in n8n. Hier läuft sie im Browser,
// damit auch Änderungen von Hand sofort geprüft werden.
const FLOSKELN = [
  'mit großem interesse', 'hiermit bewerbe', 'hiermit möchte', 'mit großer begeisterung', 'begeister',
  'leidenschaft', 'brenne für', 'herzblut', 'wertvollen beitrag', 'mehrwert', 'synergie', 'dynamisch',
  'spannend', 'herausforderung', 'teamfähig', 'teamplayer', 'belastbar', 'lösungsorientiert', 'proaktiv',
  'motiviert', 'hohe motivation', 'kommunikationsstärke', 'ausgeprägt', 'eigenmotivation', 'ich bin überzeugt',
  'ich bin mir sicher', 'ich bin zuverlässig', 'ich bin flexibel', 'ich bin pünktlich', 'offen für neues',
  'leider', 'obwohl ich noch', 'trotz fehlender', 'zeichnet sich', 'ganzheitlich', 'maßgeschneidert', 'nahtlos',
  'schnelllebig', 'heutigen zeit', 'umfangreiche erfahrung', 'zahlreiche projekte', 'jederzeit gerne',
  'würde mich sehr freuen', 'frischen wind', 'ich persönlich', 'von a bis z', 'unternehmenskultur',
  'genau hier', 'genau das', 'nicht nur', 'sondern auch',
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
  return treffer
}
