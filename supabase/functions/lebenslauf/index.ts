// Edge Function: lebenslauf/erstellen und lebenslauf/anpassen
// Verträge: n8n/lebenslauf.md, n8n/lebenslauf-anpassen.md

import { antwort, bediene, fehler, text, type Kontext } from '../_shared/http.ts'
import { kiJson } from '../_shared/ki.ts'

const ERSTELLEN_PROMPT = `Du setzt einen Lebenslauf auf Deutsch. Du bekommst nur den Rohtext und Ergänzungen. Du erfindest keine Arbeitgeber, Daten, Abschlüsse, Orte, Zahlen oder Kenntnisse. Was im Text nicht steht, bleibt ein leerer String oder fällt weg. Weiche Begriffe wie teamfähig, belastbar oder kommunikativ schreibst du nur, wenn der Text dafür einen konkreten Beleg hat.

Reihenfolge: neueste Station zuerst, wenn sich die Jahre lesen lassen. Sonst die Reihenfolge des Textes. Datumsangaben so lassen, wie sie im Text stehen.

Stichpunkte beginnen mit einem Tätigkeitswort und nennen die Sache: was die Person getan hat, womit, und was dabei herausgekommen ist. Kein „ich“. Höchstens vier Stichpunkte pro Station, jeder ein Satz, höchstens 220 Zeichen.

Kurzprofil: genau ein kurzer Absatz, höchstens drei Sätze und 380 Zeichen. Er steht oben und sagt, wer die Person fachlich ist und warum sie passt. Kompakt, ein Absatz, keine Aufzählung, kein „ich“. Nur aus dem, was der Text hergibt. Sonst leer.

Kein Foto, kein Geburtsdatum, kein Familienstand, kein Gehalt. Antworte nur mit JSON:
{
  "lebenslauf": {
    "kurzprofil": "",
    "stationen": [{ "von": "", "bis": "", "rolle": "", "arbeitgeber": "", "ort": "", "punkte": [""] }],
    "ausbildung": [{ "von": "", "bis": "", "abschluss": "", "stelle": "", "ort": "" }],
    "kenntnisse": [""],
    "sprachen": [""]
  }
}
Es braucht mindestens eine Station oder eine Ausbildung.`

const ANPASSEN_PROMPT = `Du schreibst nur den kurzen Absatz oben auf einem Lebenslauf neu, passend zu einer konkreten Ausschreibung. Quelle sind nur cv_text und zusatz. Du erfindest keine Arbeitgeber, Daten, Abschlüsse, Orte, Zahlen oder Kenntnisse.

Genau ein Absatz, höchstens drei Sätze und 380 Zeichen. Er sagt, wer die Person fachlich ist und warum sie zu dieser Stelle passt. Kompakt, keine Aufzählung, kein „ich“. Fehlt eine Ausschreibung und steht in job_text stattdessen eine berufliche Richtung, schreibst du den Absatz für diese Richtung: Du stellst nach vorn, was aus dem Lebenslauf dorthin trägt, und behauptest keine Erfahrung in dem Feld, die es nicht gibt. Der bisherige kurzprofil-Text ist die Vorlage, die du überarbeitest. Steht in kommentar, was anders werden soll, hältst du dich daran. Fehlt der Kommentar, schreibst du die Vorlage passend zur Stelle neu.

Antworte nur mit JSON: { "kurzprofil": "" }`

bediene({
  erstellen: erstelle,
  anpassen: passeAn,
})

async function erstelle(k: Kontext): Promise<Response> {
  const cv = text(k.body.cv_text, 12_000)
  const zusatz = text(k.body.zusatz, 4_000)
  if (cv.split(/\s+/).length < 20) {
    return fehler(400, 'zu_wenig_angaben', 'Dafür braucht es den Lebenslauf-Text.')
  }

  const roh = await kiJson(ERSTELLEN_PROMPT, { cv_text: cv, zusatz })
  const lebenslauf = roh.lebenslauf
  if (typeof lebenslauf !== 'object' || lebenslauf === null) {
    throw new Error('Lebenslauf fehlt in der Antwort')
  }
  return antwort(200, { status: 'ok', lebenslauf })
}

async function passeAn(k: Kontext): Promise<Response> {
  const cv = text(k.body.cv_text, 12_000)
  if (cv.split(/\s+/).length < 20) {
    return fehler(400, 'zu_wenig_angaben', 'Dafür braucht es den Lebenslauf-Text.')
  }

  const roh = await kiJson(ANPASSEN_PROMPT, {
    cv_text: cv,
    zusatz: text(k.body.zusatz, 4_000),
    kurzprofil: text(k.body.kurzprofil, 500),
    kommentar: text(k.body.kommentar, 1_000),
    firma: text(k.body.firma, 200),
    stelle: text(k.body.stelle, 200),
    job_text: text(k.body.job_text, 6_000),
  })

  return antwort(200, {
    status: 'ok',
    kurzprofil: text(roh.kurzprofil, 400),
  })
}
