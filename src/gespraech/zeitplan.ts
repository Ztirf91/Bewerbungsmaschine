// Was vor einem Vorstellungsgespräch zu tun ist, abhängig von der Zeit bis zum Termin.
// Wenig Zeit verkürzt die Schritte oder lässt einzelne weg, die Reihenfolge bleibt.

export const ZEITRAEUME = ['woche', 'tage', 'morgen', 'heute'] as const
export type Zeitraum = (typeof ZEITRAEUME)[number]

export const ZEITRAUM_TEXT: Record<Zeitraum, { name: string; umfang: string }> = {
  woche: { name: 'Eine Woche oder mehr', umfang: 'Etwa acht Stunden, verteilt auf mehrere Tage. Auch ein Probegespräch passt rein.' },
  tage: { name: 'Zwei bis sechs Tage', umfang: 'Etwa sechs bis sieben Stunden, verteilt auf die Tage.' },
  morgen: { name: 'Morgen', umfang: 'Drei bis vier Stunden heute. Nur das, was am meisten bringt.' },
  heute: { name: 'Heute', umfang: 'Gut eine Stunde. Beispiele und Selbstvorstellung gehen vor.' },
}

export type ZeitAusTermin = { art: 'kein_termin' } | { art: 'vorbei' } | { art: 'zeitraum'; zeitraum: Zeitraum; tage: number }

/** Zählt Kalendertage, nicht Stunden: Ein Termin morgen früh ist „morgen“, auch wenn es nur 14 Stunden sind. */
export function zeitAusTermin(termin: string | null, jetzt = new Date()): ZeitAusTermin {
  if (!termin) return { art: 'kein_termin' }
  const zeitpunkt = new Date(termin)
  if (zeitpunkt.getTime() < jetzt.getTime()) return { art: 'vorbei' }
  const mitternacht = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const tage = Math.round((mitternacht(zeitpunkt) - mitternacht(jetzt)) / 86_400_000)
  const zeitraum: Zeitraum = tage === 0 ? 'heute' : tage === 1 ? 'morgen' : tage <= 6 ? 'tage' : 'woche'
  return { art: 'zeitraum', zeitraum, tage }
}

export const PHASEN = ['zuerst', 'inhalt', 'ueben', 'vortag', 'tag', 'danach'] as const
export type Phase = (typeof PHASEN)[number]

export function phasenName(phase: Phase, zeitraum: Zeitraum): string {
  switch (phase) {
    case 'zuerst':
      return 'Gleich zu Beginn'
    case 'inhalt':
      return zeitraum === 'woche' ? 'In den ersten Tagen' : 'Vorbereiten'
    case 'ueben':
      return zeitraum === 'woche' ? 'Zwei, drei Tage vorher' : 'Üben'
    case 'vortag':
      return zeitraum === 'heute' ? 'Vor dem Losgehen' : zeitraum === 'morgen' ? 'Heute Abend' : 'Am Vortag'
    case 'tag':
      return 'Am Tag selbst'
    case 'danach':
      return 'Danach'
  }
}

/** Welcher Teil der Bewerbung in einem Schritt angezeigt wird. */
export type SchrittInhalt =
  | 'anforderungen'
  | 'firma'
  | 'unterlagen'
  | 'beispiele'
  | 'vorstellung'
  | 'luecken'
  | 'typische_fragen'
  | 'eigene_fragen'
  | 'danach'

export interface Schritt {
  id: string
  phase: Phase
  titel: string
  /** Nur die Zeiträume, in denen der Schritt vorkommt, mit der Dauer dafür. */
  dauer: Partial<Record<Zeitraum, string>>
  text: string | Partial<Record<Zeitraum, string>>
  inhalt?: SchrittInhalt
}

const SCHRITTE: Schritt[] = [
  {
    id: 'termin',
    phase: 'zuerst',
    titel: 'Termin klären',
    dauer: { woche: '15 Min.', tage: '15 Min.', morgen: '10 Min.' },
    text: 'Bestätige den Termin und frag nach, was du nicht weißt: vor Ort oder per Video, wie lange, wer dabei ist. Trag den Termin in der Bewerbung ein.',
  },
  {
    id: 'anzeige',
    phase: 'inhalt',
    titel: 'Anzeige noch mal lesen',
    dauer: { woche: '30 Min.', tage: '30 Min.', morgen: '20 Min.', heute: '10 Min.' },
    text: 'Markiere, was ausdrücklich verlangt wird und welche Aufgaben in den ersten Monaten anstehen. Genau danach wird gefragt, direkt oder über „Erzählen Sie von einer Situation, in der …“.',
    inhalt: 'anforderungen',
  },
  {
    id: 'firma',
    phase: 'inhalt',
    titel: 'Das Unternehmen kennen',
    dauer: { woche: '1–2 Std.', tage: '1 Std.', morgen: '30 Min.', heute: '10 Min.' },
    text: {
      woche:
        'Was verkauft es, an wen? Was ist gerade neu: Produkt, Standort, Meldungen? Wie beschreibt es sich selbst? Wer führt das Gespräch (Website, LinkedIn, Xing)? Kennst du jemanden, der dort arbeitet, frag nach. Halte alles auf einer Seite fest. Ziel ist ein Satz, warum genau dieses Unternehmen, der nur hier passt.',
      tage: 'Was verkauft es, an wen? Was ist gerade neu? Wie beschreibt es sich selbst? Wer führt das Gespräch? Ziel ist ein Satz, warum genau dieses Unternehmen, der nur hier passt.',
      morgen: 'Startseite, „Über uns“, Neuigkeiten. Dazu kurz die Personen, die du triffst. Ziel ist ein Satz, warum genau dieses Unternehmen.',
      heute: 'Startseite und „Über uns“. Merk dir eine Sache, die dich wirklich interessiert.',
    },
    inhalt: 'firma',
  },
  {
    id: 'unterlagen',
    phase: 'inhalt',
    titel: 'Eigene Unterlagen kennen',
    dauer: { woche: '15 Min.', tage: '15 Min.', morgen: '15 Min.', heute: '5 Min.' },
    text: 'Lies Anschreiben und Lebenslauf so, wie die andere Seite sie liest. Alles, was drinsteht, kann gefragt werden. Was du sagst, soll dazu passen.',
    inhalt: 'unterlagen',
  },
  {
    id: 'beispiele',
    phase: 'inhalt',
    titel: 'Beispiele aus deiner Erfahrung',
    dauer: { woche: '2 Std.', tage: '1–2 Std.', morgen: '40 Min.', heute: '15 Min.' },
    text: {
      woche:
        'Für jede Anforderung eine echte Situation, in vier Stichpunkten: Situation, Aufgabe, was du selbst getan hast, Ergebnis. Der größte Teil gehört dem, was du getan hast. Sag „ich“, nicht „wir“. Das Ergebnis darf eine Zahl sein oder ein Vorher und Nachher. Gesprochen 60 bis 90 Sekunden.',
      tage: 'Für jede Anforderung eine echte Situation, in vier Stichpunkten: Situation, Aufgabe, was du selbst getan hast, Ergebnis. Sag „ich“, nicht „wir“. Gesprochen 60 bis 90 Sekunden.',
      morgen: 'Für die drei wichtigsten Anforderungen je eine Situation: Situation, Aufgabe, was du getan hast, Ergebnis. Ein Beispiel darf zwei Anforderungen abdecken.',
      heute: 'Zwei Beispiele, die du sicher erzählen kannst: Situation, Aufgabe, was du getan hast, Ergebnis.',
    },
    inhalt: 'beispiele',
  },
  {
    id: 'vorstellung',
    phase: 'inhalt',
    titel: 'Selbstvorstellung in zwei Minuten',
    dauer: { woche: '20 Min.', tage: '20 Min.', morgen: '20 Min.', heute: '10 Min.' },
    text: 'Was du heute machst, zwei Stationen, die zur Stelle passen, und warum du dich hier bewirbst. Stichpunkte, kein auswendig gelernter Text.',
    inhalt: 'vorstellung',
  },
  {
    id: 'luecken',
    phase: 'inhalt',
    titel: 'Heikle Fragen vorbereiten',
    dauer: { woche: '30 Min.', tage: '30 Min.', morgen: '20 Min.', heute: '5 Min.' },
    text: 'Wo die Anzeige mehr verlangt, als dein Lebenslauf zeigt, wird nachgefragt. Dazu kommen Schwächen und der Grund für den Wechsel. Ehrlich antworten, kurz bleiben und mit dem enden, was du tust oder kannst.',
    inhalt: 'luecken',
  },
  {
    id: 'eigene_fragen',
    phase: 'inhalt',
    titel: 'Eigene Fragen notieren',
    dauer: { woche: '15 Min.', tage: '15 Min.', morgen: '15 Min.', heute: '5 Min.' },
    text: 'Drei bis fünf Fragen, die du wirklich wissen willst. Schreib sie auf und nimm sie mit. Gehalt und Urlaub erst, wenn die andere Seite das Thema aufmacht.',
    inhalt: 'eigene_fragen',
  },
  {
    id: 'gehalt',
    phase: 'inhalt',
    titel: 'Gehaltsvorstellung festlegen',
    dauer: { woche: '30 Min.', tage: '30 Min.', morgen: '20 Min.' },
    text: 'Such Vergleichswerte für Beruf, Region und Erfahrung, zum Beispiel im Entgeltatlas der Arbeitsagentur oder im Tarifvertrag. Leg eine Spanne fest und nenne auf Nachfrage eine Jahressumme brutto. Zusatzleistungen gehören dazu.',
  },
  {
    id: 'ueben',
    phase: 'ueben',
    titel: 'Laut üben',
    dauer: { woche: '1 Std.', tage: '1 Std.', morgen: '30 Min.', heute: '10 Min.' },
    text: {
      woche: 'Sag Selbstvorstellung, Beispiele und die typischen Fragen laut. Nimm dich einmal auf und hör es dir an. Erst gesprochen merkst du, wo es hakt.',
      tage: 'Sag Selbstvorstellung, Beispiele und die typischen Fragen laut. Nimm dich einmal auf und hör es dir an.',
      morgen: 'Geh einmal alles laut durch. Allein reicht.',
      heute: 'Selbstvorstellung und „Warum wir?“ einmal laut sagen.',
    },
    inhalt: 'typische_fragen',
  },
  {
    id: 'probe',
    phase: 'ueben',
    titel: 'Probegespräch mit Rückmeldung',
    dauer: { woche: '45 Min.', tage: '45 Min.' },
    text: 'Bitte jemanden, dich 20 Minuten mit Fragen aus der Anzeige zu befragen. Danach: Was war klar, wo warst du zu lang, wo fehlte das Ergebnis? Nur Wiederholen bringt wenig. Was hilft, sind gegliederte Antworten und eine ehrliche Rückmeldung.',
  },
  {
    id: 'logistik',
    phase: 'vortag',
    titel: 'Weg, Technik, Unterlagen',
    dauer: { woche: '30 Min.', tage: '30 Min.', morgen: '20 Min.', heute: '10 Min.' },
    text: {
      woche:
        'Vor Ort: Weg und Fahrzeit prüfen, Puffer einplanen. Per Video: Link, Kamera, Ton und einen ruhigen Platz testen. Lebenslauf, Anschreiben, Anzeige und deine Fragen bereitlegen, dazu Stift und Papier. Kleidung rauslegen, früh schlafen.',
      tage: 'Vor Ort: Weg und Fahrzeit prüfen, Puffer einplanen. Per Video: Link, Kamera, Ton und einen ruhigen Platz testen. Unterlagen und deine Fragen bereitlegen, dazu Stift und Papier. Früh schlafen.',
      morgen: 'Weg oder Technik prüfen, Unterlagen und Fragen bereitlegen, Kleidung rauslegen. Dann aufhören und früh schlafen.',
      heute: 'Weg oder Technik prüfen, Unterlagen und Fragen einpacken.',
    },
  },
  {
    id: 'tag',
    phase: 'tag',
    titel: 'Ruhig ankommen',
    dauer: { woche: '15 Min.', tage: '15 Min.', morgen: '15 Min.', heute: '15 Min.' },
    text: 'Zehn Minuten früher da sein, per Video fünf Minuten früher im Raum. Nur noch Notizen und Fragen überfliegen, kein neuer Stoff. Handy aus.',
  },
  {
    id: 'danach',
    phase: 'danach',
    titel: 'Danach festhalten',
    dauer: { woche: '15 Min.', tage: '15 Min.', morgen: '15 Min.', heute: '15 Min.' },
    text: 'Noch am selben Tag: Welche Fragen kamen, was lief gut, was nicht, wie geht es weiter? Schreib es in die Notizen der Bewerbung und setz den nächsten Schritt.',
    inhalt: 'danach',
  },
]

export function schritteFuer(zeitraum: Zeitraum): Schritt[] {
  return SCHRITTE.filter((schritt) => schritt.dauer[zeitraum] !== undefined)
}

export function schrittText(schritt: Schritt, zeitraum: Zeitraum): string {
  return typeof schritt.text === 'string' ? schritt.text : (schritt.text[zeitraum] ?? '')
}

export const TYPISCHE_FRAGEN = [
  'Erzählen Sie etwas über sich.',
  'Warum bewerben Sie sich bei uns?',
  'Warum sollten wir Sie nehmen?',
  'Was sind Ihre Stärken, was Ihre Schwächen?',
  'Worauf sind Sie stolz, und was ist schiefgegangen?',
  'Warum wollen Sie wechseln?',
  'Was wissen Sie über uns?',
  'Wo sehen Sie sich in ein paar Jahren?',
  'Welche Gehaltsvorstellung haben Sie?',
]

export const EIGENE_FRAGEN = [
  'Wie sieht eine typische Woche in dieser Stelle aus?',
  'Woran merken Sie nach sechs Monaten, dass die Besetzung gut war?',
  'Mit wem arbeite ich am meisten zusammen?',
  'Wie läuft die Einarbeitung?',
  'Wie geht es nach diesem Gespräch weiter?',
]

/** Die Anzahl der Beispiele, die im Zeitraum realistisch sind. */
export function beispielZahl(zeitraum: Zeitraum): number | null {
  if (zeitraum === 'morgen') return 3
  if (zeitraum === 'heute') return 2
  return null
}
