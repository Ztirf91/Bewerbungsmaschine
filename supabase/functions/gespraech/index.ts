// Edge Function: gespraech/fragen, gespraech/rueckmeldung, gespraech/geschichte, gespraech/abschrift
// Probegespräch zu einer Bewerbung und Hilfe beim Ordnen von Beispielgeschichten. Gespeichert wird hier nichts.
// abschrift wandelt eine eingesprochene Antwort in Text um. Die Aufnahme wird weder gespeichert noch geloggt.

import { antwort, bediene, fehler, ladeProfil, text, type Kontext } from '../_shared/http.ts'
import { kiJson } from '../_shared/ki.ts'
import { kostenUsdAudio, merkeNutzung } from '../_shared/nutzung.ts'

const FRAGEN_PROMPT = `Du bereitest eine Person auf ein Vorstellungsgespräch in Deutschland vor. Du schreibst die Fragen, die in diesem Gespräch für diese Stelle wahrscheinlich kommen – nicht die Liste, die in jedem Ratgeber steht.
Du bekommst die Stellenanzeige, die Analyse (Zuordnung Anforderung ↔ Beleg, Lücken), den Lebenslauf und die Titel der Beispielgeschichten, die die Person schon gesammelt hat.

Schreib genau sieben Fragen, in der Reihenfolge eines echten Gesprächs:
1. einstieg: die Bitte, sich vorzustellen, zugeschnitten auf die Stelle.
2. motivation: warum diese Stelle, dieser Arbeitgeber. Bezieh dich auf etwas Konkretes aus der Anzeige.
3. und 4. fachlich: zu den zwei wichtigsten Anforderungen der Anzeige. Frag so, wie eine Fachvorgesetzte fragt, die wissen will, ob die Person das kann.
5. verhalten: „Erzählen Sie von einer Situation, in der …“ zu einer Anforderung, die sich nur am Verhalten zeigt (Konflikt, Zeitdruck, Fehler, Zusammenarbeit).
6. luecke: die unangenehmste Frage, die sich aus Lücken oder Brüchen ergibt (fehlende Anforderung, Wechsel, Pause, Quereinstieg). Sachlich gestellt, nicht gehässig. Gibt es keine Lücke, frag nach der schwächsten Zuordnung.
7. rahmen: Gehaltsvorstellung, Eintritt oder Arbeitsort – was bei dieser Stelle am ehesten heikel ist.

Sie-Form, so wie im Gespräch gesprochen wird. Eine Frage, kein Fragenbündel.
worauf: ein bis zwei Sätze in Du-Form, worauf es bei der Antwort ankommt und was die Fragenden wirklich wissen wollen. Kein fertiger Antworttext.
Passe das Niveau an Stelle und Lebenslauf an: Bei einem Berufseinstieg oder einer Helfertätigkeit sind die Fragen einfacher und alltagsnäher als bei einer Fachposition.
Erfinde nichts über Arbeitgeber oder Person.

Antworte nur mit JSON: { "fragen": [{ "frage": "", "art": "einstieg | motivation | fachlich | verhalten | luecke | rahmen", "worauf": "" }] }`

const RUECKMELDUNG_PROMPT = `Du gibst einer Person Rückmeldung auf eine geübte Antwort im Vorstellungsgespräch. Du bist eine erfahrene Personalerin, die es gut mit ihr meint und deshalb ehrlich ist.
Du-Form, kurze Sätze, Alltagssprache. Kein Lob als Polster, keine Noten, keine Floskeln.

Du bekommst Stelle und Arbeitgeber, die Frage, worauf es ankommt, die Antwort, den Lebenslauf und die Beispielgeschichten der Person.

gut: Null bis drei Punkte, die in der Antwort wirklich tragen. Zitier oder benenne die Stelle. Wenn nichts trägt, leere Liste.
fehlt: Ein bis drei Punkte, was fehlt oder schadet. Typisch: kein konkretes Beispiel, kein Ergebnis, „wir“ statt „ich“, Frage nicht beantwortet, zu lang, Ausweichen bei der Lücke, Schlechtreden früherer Arbeitgeber. Bei Fragen nach einer Situation prüfst du: Lage, eigene Aufgabe, was die Person selbst getan hat, was dabei herauskam.
besser: Eine bessere Fassung in Ich-Form, höchstens 120 Wörter, so wie man spricht. Bau sie nur aus dem, was die Person gesagt hat, was im Lebenslauf steht oder in ihren Beispielgeschichten. Erfinde keine Zahlen, Projekte, Arbeitgeber oder Ergebnisse. Wo ein Detail fehlt, setz eine eckige Klammer als Platzhalter, z. B. [Ergebnis: Was kam dabei heraus?].
geschichte: Wenn eine Beispielgeschichte der Person hier besser passt als das, was sie erzählt hat, nenne genau deren Titel. Sonst leer.

Bei der Gehaltsfrage: Nenne keine Zahl. Sag, ob die Antwort eine Spanne nennt und sie begründet, und verweise darauf, die Spanne vorher zu prüfen (Tarifvertrag, Entgeltatlas der Bundesagentur).
Ist die Antwort sehr kurz oder leer, sag in fehlt, was eine Antwort mindestens bräuchte, und schreib besser als Gerüst mit Platzhaltern.

Antworte nur mit JSON: { "gut": [""], "fehlt": [""], "besser": "", "geschichte": "" }`

const GESCHICHTE_PROMPT = `Eine Person erzählt in Stichworten oder ein paar Sätzen ein Erlebnis aus Arbeit, Ausbildung, Ehrenamt oder Alltag. Du ordnest es, damit sie es im Vorstellungsgespräch erzählen kann.
Du erfindest nichts. Was die Person nicht gesagt hat, bleibt leer und kommt als Frage in fehlt.

titel: drei bis sechs Wörter, an denen die Person die Geschichte wiedererkennt.
situation: Wo und wann war das, was war los. Ein bis zwei Sätze, Ich-Form.
aufgabe: Was war ihre Aufgabe oder das Problem, das sie lösen musste.
handlung: Was sie selbst getan hat, Schritt für Schritt. „Ich“, nicht „wir“.
ergebnis: Was dabei herauskam. Zahlen nur, wenn sie in der Erzählung stehen.
themen: Zwei bis vier Stichworte, wofür die Geschichte ein Beleg ist (z. B. Zuverlässigkeit, Umgang mit Kunden, Konflikt, Organisation, Lernen aus Fehler).
fehlt: Eine Frage, die die größte Lücke schließt (meist: was genau hast du getan, oder was kam heraus). Leer, wenn nichts fehlt.

Sprich die Sprache der Person. Mach aus einem einfachen Erlebnis kein Managementprojekt.
Antworte nur mit JSON: { "titel": "", "situation": "", "aufgabe": "", "handlung": "", "ergebnis": "", "themen": [""], "fehlt": "" }`

bediene({ fragen, rueckmeldung, geschichte, abschrift })

function alsObjekt(wert: unknown): Record<string, unknown> {
  return typeof wert === 'object' && wert !== null && !Array.isArray(wert) ? (wert as Record<string, unknown>) : {}
}

/** Die Bewerbung der angemeldeten Person. Fremde Bewerbungen sind wegen RLS nicht sichtbar. */
async function ladeBewerbung(k: Kontext) {
  const id = text(k.body.bewerbung_id, 60)
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  const { data, error } = await k.db
    .from('bewerbungen')
    .select('firma, stelle, job_text, passungsplan')
    .eq('id', id)
    .maybeSingle()
  if (error) throw new Error(`Bewerbung: ${error.message}`)
  return data
}

/** Beispielgeschichten in Kurzform. Fehlt die Tabelle noch, geht es ohne. */
async function ladeGeschichten(k: Kontext) {
  const { data, error } = await k.db
    .from('geschichten')
    .select('titel, situation, handlung, ergebnis, themen')
    .order('aktualisiert_am', { ascending: false })
    .limit(12)
  if (error) return []
  return (data ?? []).map((zeile) => ({
    titel: text(zeile.titel, 120),
    kurz: [text(zeile.situation, 300), text(zeile.handlung, 400), text(zeile.ergebnis, 300)].filter(Boolean).join(' '),
    themen: Array.isArray(zeile.themen) ? zeile.themen.slice(0, 5) : [],
  }))
}

const KEINE_BEWERBUNG = 'Diese Bewerbung gibt es nicht (mehr).'

async function fragen(k: Kontext): Promise<Response> {
  const bewerbung = await ladeBewerbung(k)
  if (!bewerbung) return fehler(404, 'nicht_gefunden', KEINE_BEWERBUNG)
  const anzeige = text(bewerbung.job_text, 12_000)
  if (anzeige.length < 80) {
    return fehler(400, 'keine_anzeige', 'Ohne Stellenanzeige lassen sich keine passenden Fragen stellen. Trag den Anzeigentext oben unter „Deine Grundlage“ nach.')
  }
  const profil = await ladeProfil(k)
  const geschichten = await ladeGeschichten(k)

  const roh = await kiJson(FRAGEN_PROMPT, {
    firma: text(bewerbung.firma, 200),
    stelle: text(bewerbung.stelle, 200),
    stellenanzeige: anzeige,
    analyse: alsObjekt(bewerbung.passungsplan),
    lebenslauf: profil.cv,
    ergaenzungen: profil.zusatz,
    geschichten: geschichten.map((eintrag) => eintrag.titel),
  })
  return antwort(200, { fragen: Array.isArray(roh.fragen) ? roh.fragen : [] })
}

async function rueckmeldung(k: Kontext): Promise<Response> {
  const frage = text(k.body.frage, 500)
  const eigene = text(k.body.antwort, 4_000)
  if (!frage) return fehler(400, 'zu_wenig_angaben', 'Es fehlt die Frage.')
  if (eigene.split(/\s+/).filter(Boolean).length < 5) {
    return fehler(400, 'zu_wenig_angaben', 'Schreib mindestens einen Satz. Stichworte reichen, aber eine Antwort braucht es.')
  }
  const bewerbung = await ladeBewerbung(k)
  if (!bewerbung) return fehler(404, 'nicht_gefunden', KEINE_BEWERBUNG)
  const profil = await ladeProfil(k)
  const geschichten = await ladeGeschichten(k)

  const roh = await kiJson(RUECKMELDUNG_PROMPT, {
    firma: text(bewerbung.firma, 200),
    stelle: text(bewerbung.stelle, 200),
    luecken: alsObjekt(bewerbung.passungsplan).luecken ?? [],
    frage,
    art: text(k.body.art, 20),
    worauf: text(k.body.worauf, 600),
    antwort: eigene,
    lebenslauf: profil.cv,
    ergaenzungen: profil.zusatz,
    geschichten,
  })
  return antwort(200, roh)
}

async function geschichte(k: Kontext): Promise<Response> {
  const notiz = text(k.body.notiz, 4_000)
  if (notiz.split(/\s+/).filter(Boolean).length < 8) {
    return fehler(400, 'zu_wenig_angaben', 'Erzähl in ein paar Sätzen, was passiert ist. Stichworte reichen.')
  }
  const roh = await kiJson(GESCHICHTE_PROMPT, { erzaehlung: notiz })
  return antwort(200, roh)
}

// ---------- Eingesprochene Antwort ----------

const MODELL_ABSCHRIFT = Deno.env.get('OPENAI_MODEL_ABSCHRIFT') ?? 'gpt-transcribe'
/** Obergrenze der Aufnahme in Base64-Zeichen (rund 6 MB Audio). Drei Minuten Sprache liegen weit darunter. */
const AUDIO_MAX_ZEICHEN = 8_000_000
const AUDIO_MAX_SEKUNDEN = 300
/** Erlaubte Formate und die Dateiendung, an der OpenAI das Format erkennt. */
const AUDIO_ENDUNG: Record<string, string> = {
  'audio/webm': 'webm',
  'audio/mp4': 'mp4',
  'audio/ogg': 'ogg',
  'audio/wav': 'wav',
  'audio/mpeg': 'mp3',
}

async function schreibeAb(datei: Blob, schluessel: string, mitSprache: boolean): Promise<Response> {
  const formular = new FormData()
  formular.append('file', datei, `antwort.${AUDIO_ENDUNG[datei.type]}`)
  formular.append('model', MODELL_ABSCHRIFT)
  formular.append('response_format', 'json')
  if (mitSprache) formular.append('languages[]', 'de')
  return await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${schluessel}` },
    body: formular,
    signal: AbortSignal.timeout(90_000),
  })
}

async function abschrift(k: Kontext): Promise<Response> {
  const typ = text(k.body.typ, 60).split(';')[0]!.trim().toLowerCase()
  const roh = typeof k.body.audio === 'string' ? k.body.audio : ''
  if (!AUDIO_ENDUNG[typ]) {
    return fehler(400, 'format', 'Dieses Aufnahmeformat wird nicht unterstützt. Tipp deine Antwort bitte ein.')
  }
  if (roh.length < 1_000) return fehler(400, 'zu_wenig_angaben', 'Die Aufnahme war leer. Bitte noch einmal sprechen.')
  if (roh.length > AUDIO_MAX_ZEICHEN) {
    return fehler(400, 'zu_lang', 'Die Aufnahme ist zu lang. Sprich höchstens drei Minuten am Stück.')
  }

  let datei: Blob
  try {
    const binaer = atob(roh)
    const daten = new Uint8Array(binaer.length)
    for (let i = 0; i < binaer.length; i++) daten[i] = binaer.charCodeAt(i)
    datei = new Blob([daten], { type: typ })
  } catch {
    return fehler(400, 'ungueltig', 'Die Aufnahme war nicht lesbar. Bitte noch einmal sprechen.')
  }

  const schluessel = Deno.env.get('OPENAI_API_KEY')
  if (!schluessel) throw new Error('Secret OPENAI_API_KEY fehlt')

  // Mit Sprachhinweis „de“. Lehnt die Schnittstelle das Feld ab, noch einmal ohne: Dann erkennt das Modell die Sprache selbst.
  let res = await schreibeAb(datei, schluessel, true)
  if (res.status === 400) {
    await res.body?.cancel()
    res = await schreibeAb(datei, schluessel, false)
  }
  if (!res.ok) {
    let extra = ''
    try {
      const meldung = await res.json()
      if (typeof meldung?.error?.message === 'string') extra = `: ${meldung.error.message}`
    } catch {
      // Ohne lesbare Fehlermeldung bleibt der Status.
    }
    throw new Error(`OpenAI (Abschrift) antwortet mit ${res.status}${extra}`)
  }
  const ergebnis = await res.json()

  // Abgerechnet wird nach Minuten. Meldet OpenAI die Dauer nicht, gilt die Angabe des Browsers,
  // nach unten begrenzt durch die Dateigröße, damit eine zu klein gemeldete Dauer das Tageslimit nicht aushebelt.
  const gemeldet = Number(ergebnis?.usage?.seconds)
  const ausBrowser = Math.max(Number(k.body.sekunden) || 0, datei.size / 40_000, 1)
  const sekunden = Math.min(AUDIO_MAX_SEKUNDEN, Math.ceil(Number.isFinite(gemeldet) && gemeldet > 0 ? gemeldet : ausBrowser))
  await merkeNutzung(
    MODELL_ABSCHRIFT,
    Number(ergebnis?.usage?.input_tokens) || 0,
    Number(ergebnis?.usage?.output_tokens) || 0,
    kostenUsdAudio(MODELL_ABSCHRIFT, sekunden),
  )

  const gesprochen = text(ergebnis?.text, 4_000)
  if (!gesprochen) {
    return fehler(400, 'nichts_gehoert', 'In der Aufnahme war nichts zu verstehen. Sprich näher am Mikrofon und versuch es noch einmal.')
  }
  return antwort(200, { text: gesprochen, sekunden })
}
