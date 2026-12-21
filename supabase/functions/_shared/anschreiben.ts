// Schreibregel und Floskel-Check – gleiche Listen wie in der App (src/lib/anschreiben.ts).

export const SCHREIBREGEL =
  'Schreibregel, nicht zitieren und nicht in den Brief schreiben: Der Brief muss klingen, als hätte ihn die Person selbst geschrieben. Kein Werbeton, keine Floskel, keine Begeisterung ohne einen konkreten Beleg aus dem Lebenslauf. Keine Gedankenstriche, keine Ausrufezeichen, kein „nicht nur … sondern auch“, kein „genau hier“, kein „hiermit bewerbe ich mich“, kein „mit großem Interesse“, kein „würde mich freuen“. Kurze, ungleiche Sätze. Eine Sache pro Satz. Nenne Arbeitgeber, Aufgabe und Ergebnis. Was nicht im Lebenslauf steht, weglassen.'

const FLOSKELN = [
  'mit großem interesse',
  'hiermit bewerbe',
  'hiermit möchte',
  'mit großer begeisterung',
  'begeister',
  'leidenschaft',
  'brenne für',
  'herzblut',
  'wertvollen beitrag',
  'mehrwert',
  'synergie',
  'dynamisch',
  'spannend',
  'herausforderung',
  'teamfähig',
  'teamplayer',
  'belastbar',
  'lösungsorientiert',
  'proaktiv',
  'motiviert',
  'hohe motivation',
  'kommunikationsstärke',
  'ausgeprägt',
  'eigenmotivation',
  'ich bin überzeugt',
  'ich bin mir sicher',
  'ich bin zuverlässig',
  'ich bin flexibel',
  'ich bin pünktlich',
  'offen für neues',
  'leider',
  'obwohl ich noch',
  'trotz fehlender',
  'zeichnet sich',
  'ganzheitlich',
  'maßgeschneidert',
  'nahtlos',
  'schnelllebig',
  'heutigen zeit',
  'umfangreiche erfahrung',
  'zahlreiche projekte',
  'jederzeit gerne',
  'würde mich sehr freuen',
  'würde mich freuen',
  'frischen wind',
  'ich persönlich',
  'von a bis z',
  'unternehmenskultur',
  'genau hier',
  'genau das',
  'nicht nur',
  'sondern auch',
  'sofort angesprochen',
  'teil ihres teams',
  'es wäre mir eine freude',
  'positive rückmeldung',
  'in einer welt',
  'heutzutage',
  'nicht zuletzt',
  'darüber hinaus',
  'zusammenfassend',
  'abschließend',
  'passgenau',
  'punktgenau',
  'fundierte',
  'umfassende erfahrung',
  'langjährige erfahrung',
  'zeichne mich',
  'bereichern',
  'auf augenhöhe',
  'den unterschied',
]

export interface AnschreibenTeile {
  betreff: string
  anrede: string
  haupttext: string
  schlusssatz: string
  grussformel: string
  absender_name: string
  leitsaetze?: string[]
  /** Welche Anforderung in welchem Absatz belegt ist. absatz 0 = kommt im Brief nicht vor. */
  abdeckung?: { anforderung: string; absatz: number }[]
}

export function setzeZusammen(t: AnschreibenTeile): string {
  return [t.betreff, t.anrede, t.haupttext, t.schlusssatz, `${t.grussformel}\n${t.absender_name}`].join('\n\n')
}

export function zaehleWoerter(text: string): number {
  const sauber = text.trim()
  return sauber === '' ? 0 : sauber.split(/\s+/).length
}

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

export function alsAnschreiben(roh: unknown, fallbackName = ''): AnschreibenTeile | null {
  if (typeof roh !== 'object' || roh === null) return null
  const o = roh as Record<string, unknown>
  const str = (k: string) => (typeof o[k] === 'string' ? (o[k] as string).trim() : '')
  const betreff = str('betreff')
  const anrede = str('anrede')
  const haupttext = str('haupttext')
  const schlusssatz = str('schlusssatz')
  const grussformel = str('grussformel')
  const absender_name = str('absender_name') || fallbackName
  if (!betreff || !anrede || !haupttext) return null
  const teile: AnschreibenTeile = {
    betreff,
    anrede,
    haupttext,
    schlusssatz,
    grussformel: grussformel || 'Mit freundlichen Grüßen',
    absender_name,
  }
  if (Array.isArray(o.leitsaetze)) {
    const leitsaetze = o.leitsaetze.filter((x): x is string => typeof x === 'string').map((x) => x.trim())
    if (leitsaetze.length) teile.leitsaetze = leitsaetze
  }
  if (Array.isArray(o.abdeckung)) {
    const abdeckung = o.abdeckung
      .map((x) => (typeof x === 'object' && x !== null ? (x as Record<string, unknown>) : {}))
      .map((x) => ({
        anforderung: typeof x.anforderung === 'string' ? x.anforderung.trim().slice(0, 300) : '',
        absatz: Math.max(0, Math.min(9, Math.round(Number(x.absatz) || 0))),
      }))
      .filter((x) => x.anforderung)
      .slice(0, 12)
    if (abdeckung.length) teile.abdeckung = abdeckung
  }
  return teile
}

const STUFEN: Record<number, string> = {
  1: 'nüchtern – klassisch, zurückhaltend, direkt zur Sache',
  2: 'sachlich – knapp, mit konkretem Beleg im ersten Satz',
  3: 'ausgewogen – sachlich mit erkennbarer eigener Stimme',
  4: 'persönlich – Einstieg über eigene Erfahrung, mehr Motivation',
  5: 'mutig – starke These am Anfang, freier Aufbau',
}

export function kreativText(wert: unknown): string {
  const n = typeof wert === 'number' ? wert : Number(wert)
  return STUFEN[n] ?? STUFEN[3]
}

export const ANALYSE_PROMPT = `Du analysierst eine Stellenanzeige und einen Lebenslauf auf Deutsch.
Antworte nur mit JSON:
{
  "eckdaten": {
    "firma": "", "stelle": "", "ort": "", "bewerbungsfrist": "",
    "ansprechperson": "", "anrede": "", "ansprache": "Sie",
    "aufgaben": [], "anforderungen": []
  },
  "passungsplan": {
    "profiltyp": "erfahren | quereinstieg | einstieg",
    "passung": "hoch | mittel | gering",
    "roter_faden": "",
    "kernbotschaft": "",
    "zuordnung": [{ "anforderung": "", "beleg": "", "staerke": "direkt | übertragbar | schwach" }],
    "unterschaetzte_belege": [],
    "luecken": [],
    "umgang_mit_luecken": "",
    "motivation_anker": [],
    "firma_bezug": [],
    "sprachniveau": ""
  }
}
Regeln:
- Erfinde keine Fakten. Was in Anzeige oder Lebenslauf fehlt, bleibt leer oder fällt weg.
- firma und stelle müssen aus der Anzeige kommen. Ort und Frist nur wenn genannt.
- ansprache ist "Sie" oder "Du" je nach Ton der Anzeige.
- zuordnung: die wichtigsten Anforderungen der Anzeige, jeweils mit Beleg aus dem Lebenslauf.
- profiltyp: erfahren wenn die Person die Rolle schon ähnlich gemacht hat; quereinstieg bei übertragbarer Erfahrung; einstieg sonst.
- passung hoch/mittel/gering nach Abdeckung der Kernanforderungen.
- kernbotschaft: ein Satz in der Ich-Form, ohne den Namen der Person, was sie für diese Stelle ausmacht.
- zuordnung: 4 bis 7 Einträge. beleg nennt Arbeitgeber, Aufgabe und, wenn der Lebenslauf es hergibt, ein Ergebnis mit Zahl. Gibt es keinen Beleg, bleibt beleg leer und staerke ist "schwach".
- luecken: höchstens 5, jede höchstens 14 Wörter, nur was für diese Stelle wirklich zählt. Keine Lücke nennen, die in zuordnung schon als direkt oder übertragbar belegt ist.
- firma_bezug: bis zu 3 konkrete Dinge aus der Anzeige über Firma, Team oder Aufgabe, an die ein Brief anknüpfen kann. Nichts Allgemeines, nichts Erfundenes.
- heute steht in der Anfrage. Rechne Zeitangaben dagegen: Was laut Lebenslauf schon vorbei ist, gilt als abgeschlossen; was noch läuft, als laufend. Keine veralteten Aussagen wie „noch nicht abgeschlossen“, wenn das Enddatum vor heute liegt.`

export const BRIEF_PROMPT = `Du schreibst ein Bewerbungsanschreiben auf Deutsch.
${SCHREIBREGEL}

Antworte nur mit JSON:
{
  "betreff": "",
  "anrede": "",
  "haupttext": "Absätze getrennt durch Leerzeile",
  "schlusssatz": "",
  "grussformel": "Mit freundlichen Grüßen",
  "absender_name": "",
  "leitsaetze": ["Kerngedanke je Absatz des Haupttexts, gleiche Reihenfolge"],
  "abdeckung": [{ "anforderung": "", "absatz": 1 }]
}

Regeln:
- Nur Fakten aus Lebenslauf, Ergänzungen und Analyse. Nichts erfinden.
- Anrede aus den Eckdaten; fehlt die Person: „Sehr geehrte Damen und Herren,“
- Haupttext: 3 bis 5 Absätze, zusammen 180 bis 280 Wörter. Jeder Absatz eine klare Aussage mit Beleg.
- Der erste Absatz beginnt bei der Firma oder der Aufgabe, nicht bei der Person: ein konkreter Punkt aus firma_bezug oder der Anzeige, dann erst die Verbindung zur eigenen Arbeit. Kein Satz über sich selbst als Einstieg.
- Den Lebenslauf nicht nacherzählen. Höchstens drei Stationen, jede nur mit dem, was für diese Stelle zählt: was getan wurde und was dabei herauskam.
- Steht im Lebenslauf oder in den Ergänzungen ein Ergebnis mit Zahl, das zur Stelle passt, kommt mindestens eines in den Brief. Keine Zahl erfinden.
- passungsplan.eigene_belege (kann fehlen) hat die Person selbst nachgetragen. Sie gelten als Fakten wie der Lebenslauf und gehen vor, wenn sie eine Anforderung besser belegen.
- passungsplan.luecken_plan (kann fehlen) sagt je Lücke, wie damit umzugehen ist. "ueberbruecken": mit dem nächstliegenden echten Beleg zeigen, dass die Person das leisten kann, ohne die Lücke zu benennen. "ansprechen": ein ruhiger, ehrlicher Satz, ohne Entschuldigung und ohne „leider“, gefolgt von dem, was stattdessen da ist. "weglassen": im Brief nicht erwähnen. Hat die Lücke ein Feld beleg, ist das eine Angabe der Person und darf verwendet werden.
- abdeckung: für jede Anforderung aus passungsplan.zuordnung ein Eintrag { "anforderung": wie dort, "absatz": Nummer des Absatzes im Haupttext, der sie belegt }. Kommt sie im Brief nicht vor, absatz 0. Ehrlich bleiben: nur zählen, was wirklich im Absatz steht.
- Schlusssatz: konkret und ruhig, ohne „würde mich freuen“.
- Kreativitätsstufe steht in der Anfrage und steuert Ton und Einstieg.
- coach_kontext (kann fehlen) stammt aus dem Karrierecoach: was die Person antreibt, wohin sie will, wofür dieser Pfad steht. Das ist Hintergrund, kein Stoff. Er darf die Auswahl der Belege, die Gewichtung und die Begründung der Motivation leise lenken. Nicht zitieren, nicht nacherzählen, den Coach nie erwähnen. Keine Fakten daraus übernehmen, die nicht auch im Lebenslauf oder in den Ergänzungen stehen. Zweifel, Ängste und Privates daraus gehören nie in den Brief. Passt der Hintergrund nicht zur Stelle, bleibt er ungenutzt.`

export const ABSATZ_PROMPT = `Du überarbeitest einzelne Absätze eines Bewerbungsanschreibens auf Deutsch.
${SCHREIBREGEL}

Antworte nur mit JSON:
{ "absaetze": [{ "nr": 1, "text": "", "leitsatz": "" }] }

Regeln:
- Nur die genannten Absätze umschreiben. nr bleibt gleich.
- Nur Fakten aus Analyse und Lebenslauf. Nichts erfinden.
- Kurze, ungleiche Sätze. Eine Sache pro Satz.
- coach_kontext (kann fehlen) stammt aus dem Karrierecoach: was die Person antreibt, wohin sie will, wofür dieser Pfad steht. Das ist Hintergrund, kein Stoff. Er darf die Auswahl der Belege, die Gewichtung und die Begründung der Motivation leise lenken. Nicht zitieren, nicht nacherzählen, den Coach nie erwähnen. Keine Fakten daraus übernehmen, die nicht auch im Lebenslauf oder in den Ergänzungen stehen. Zweifel, Ängste und Privates daraus gehören nie in den Brief. Passt der Hintergrund nicht zur Stelle, bleibt er ungenutzt.`
