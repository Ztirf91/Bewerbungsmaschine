// Edge Function: stellen/suche, stellen/details, stellen/begriffe, stellen/einordnen
// suche und details fragen die öffentliche Jobsuche der Bundesagentur für Arbeit ab (kein eigener Schlüssel nötig).
// begriffe und einordnen rufen die KI. Gespeichert wird hier nichts.

import { antwort, bediene, fehler, text, textListe, type Kontext } from '../_shared/http.ts'
import { kiJson } from '../_shared/ki.ts'

const JOBSUCHE = 'https://rest.arbeitsagentur.de/jobboerse/jobsuche-service'
/** Öffentliche Kennung der Jobsuche, dokumentiert unter https://github.com/bundesAPI/jobsuche-api */
const KOPF = { 'X-API-Key': 'jobboerse-jobsuche', Accept: 'application/json' }
const SEITE_GROESSE = 25

const BEGRIFFE_PROMPT = `Eine Person sucht Stellen für eine berufliche Richtung. Du nennst Suchbegriffe für eine deutsche Jobbörse.
Gib drei bis sechs Berufs- oder Stellenbezeichnungen, so wie sie in deutschen Stellenanzeigen im Titel stehen. Je Begriff ein bis drei Wörter, ohne (m/w/d), ohne Firmennamen, ohne Orte.
Mische: die naheliegende Bezeichnung, ein bis zwei gängige andere Namen für dieselbe Arbeit, und eine Einstiegs- oder Nachbarrolle, die zum Punkt A der Person passt.
Wenn bisherige gesetzt ist, wiederhole keinen dieser Begriffe.
Nur Bezeichnungen, die es gibt. Keine erfundenen Titel.
Antworte nur mit JSON: { "begriffe": [""] }`

const EINORDNEN_PROMPT = `Du sortierst Treffer aus einer Jobbörse für eine Person vor. Du siehst nur Titel, Berufsbezeichnung, Arbeitgeber und Ort – nicht den Anzeigentext. Entsprechend vorsichtig bist du.
Du bekommst den Pfad der Person (Titel und Stern), ihre bestätigten Stärken und ihre Grenzen.

Ordne jeden Treffer ein:
- nah: Der Titel passt klar zum Pfad und nichts spricht dagegen.
- mittel: Könnte passen, der Titel lässt es offen. Oder Nachbarrolle.
- fern: Anderes Feld, deutlich andere Stufe (z. B. Leitung bei Berufseinstieg) oder verletzt erkennbar eine Grenze.
grund: höchstens ein kurzer Satz in Du-Form, was den Ausschlag gibt. Bei mittel: was im Anzeigentext zu prüfen wäre.

Gib jede refnr genau einmal zurück, unverändert. Erfinde nichts über die Stelle, was nicht im Titel steht.
Antworte nur mit JSON: { "einordnung": [{ "refnr": "", "naehe": "nah | mittel | fern", "grund": "" }] }`

bediene({ suche, details, begriffe, einordnen })

function zahl(wert: unknown, standard: number, min: number, max: number): number {
  const n = Math.round(Number(wert))
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : standard
}

function alsObjekt(wert: unknown): Record<string, unknown> {
  return typeof wert === 'object' && wert !== null && !Array.isArray(wert) ? (wert as Record<string, unknown>) : {}
}

/** Die Jobsuche antwortet gelegentlich langsam oder mit 5xx. Dann gibt es eine klare Meldung statt eines Absturzes. */
async function holeJson(url: URL): Promise<{ ok: true; daten: Record<string, unknown> } | { ok: false; status: number }> {
  try {
    const res = await fetch(url, { headers: KOPF, signal: AbortSignal.timeout(20_000) })
    if (!res.ok) return { ok: false, status: res.status }
    return { ok: true, daten: alsObjekt(await res.json()) }
  } catch {
    return { ok: false, status: 0 }
  }
}

const JOBSUCHE_FEHLER =
  'Die Jobsuche der Bundesagentur für Arbeit antwortet gerade nicht. Das liegt nicht an deiner Eingabe. Bitte in ein paar Minuten noch einmal versuchen.'

function anzeigeLink(refnr: string): string {
  return `https://www.arbeitsagentur.de/jobsuche/jobdetail/${encodeURIComponent(refnr)}`
}

async function suche(k: Kontext): Promise<Response> {
  const was = text(k.body.was, 120)
  const wo = text(k.body.wo, 80)
  if (!was) return fehler(400, 'zu_wenig_angaben', 'Für die Suche braucht es einen Suchbegriff.')

  const url = new URL(`${JOBSUCHE}/pc/v4/jobs`)
  url.searchParams.set('angebotsart', '1')
  url.searchParams.set('was', was)
  url.searchParams.set('page', String(zahl(k.body.seite, 1, 1, 20)))
  url.searchParams.set('size', String(SEITE_GROESSE))
  // „remote“ ist kein Ort. Dafür gibt es in der Jobsuche das Merkmal Homeoffice.
  if (/^(remote|home ?office|von zu ?hause)$/i.test(wo)) {
    url.searchParams.set('arbeitszeit', 'ho')
  } else if (wo) {
    url.searchParams.set('wo', wo)
    url.searchParams.set('umkreis', String(zahl(k.body.umkreis, 25, 0, 200)))
  }
  const tage = zahl(k.body.tage, 0, 0, 100)
  if (tage > 0) url.searchParams.set('veroeffentlichtseit', String(tage))

  const ergebnis = await holeJson(url)
  if (!ergebnis.ok) {
    console.error('jobsuche', ergebnis.status)
    return fehler(502, 'jobsuche_fehler', JOBSUCHE_FEHLER)
  }

  const roh = Array.isArray(ergebnis.daten.stellenangebote) ? ergebnis.daten.stellenangebote : []
  const treffer = roh.flatMap((eintrag) => {
    const e = alsObjekt(eintrag)
    const refnr = text(e.refnr, 80) || text(e.referenznummer, 80)
    const titel = text(e.titel, 300) || text(e.beruf, 300)
    if (!refnr || !titel) return []
    const ort = alsObjekt(e.arbeitsort)
    return [
      {
        refnr,
        titel,
        beruf: text(e.beruf, 200),
        arbeitgeber: text(e.arbeitgeber, 200),
        ort: text(ort.ort, 120),
        plz: text(ort.plz, 10),
        entfernung: typeof ort.entfernung === 'number' ? ort.entfernung : Number(ort.entfernung) || null,
        veroeffentlicht: text(e.aktuelleVeroeffentlichungsdatum, 20),
        eintritt: text(e.eintrittsdatum, 20),
        extern: /^https?:\/\//i.test(text(e.externeUrl, 500)) ? text(e.externeUrl, 500) : '',
        url: anzeigeLink(refnr),
      },
    ]
  })

  return antwort(200, { treffer, gesamt: zahl(ergebnis.daten.maxErgebnisse, treffer.length, 0, 1_000_000) })
}

/** Entfernt HTML-Reste. Die Beschreibungen sind meist reiner Text, einzelne Arbeitgeber liefern aber Tags mit. */
function ohneTags(roh: string): string {
  return roh
    .replace(/<br\s*\/?>(\s*)/gi, '\n')
    .replace(/<\/(p|li|div|h\d)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

async function details(k: Kontext): Promise<Response> {
  const refnr = text(k.body.refnr, 80)
  if (!/^[\w\-./ ]{4,80}$/.test(refnr)) return fehler(400, 'zu_wenig_angaben', 'Es fehlt die Referenznummer der Anzeige.')

  const ergebnis = await holeJson(new URL(`${JOBSUCHE}/pc/v4/jobdetails/${encodeURIComponent(btoa(refnr))}`))
  if (!ergebnis.ok) {
    if (ergebnis.status === 404) {
      return fehler(404, 'anzeige_weg', 'Diese Anzeige gibt es bei der Bundesagentur nicht mehr. Vermutlich ist die Stelle besetzt.')
    }
    console.error('jobdetails', ergebnis.status)
    return fehler(502, 'jobsuche_fehler', JOBSUCHE_FEHLER)
  }

  const d = ergebnis.daten
  const beschreibung = ohneTags(text(d.stellenangebotsBeschreibung, 30_000) || text(d.stellenbeschreibung, 30_000))
  const extern = text(d.externeUrl, 500) || text(d.externeURL, 500) || text(d.allianzpartnerUrl, 500)
  const titel = text(d.stellenangebotsTitel, 300) || text(d.titel, 300)
  const arbeitgeber = text(d.firma, 200) || text(d.arbeitgeber, 200)

  // Kopfzeilen voranstellen, damit die Analyse Firma und Titel sicher findet.
  const kopf = [titel && `Stelle: ${titel}`, arbeitgeber && `Arbeitgeber: ${arbeitgeber}`].filter(Boolean).join('\n')
  return antwort(200, {
    refnr,
    titel,
    arbeitgeber,
    beschreibung: beschreibung ? `${kopf}\n\n${beschreibung}`.trim() : '',
    extern: /^https?:\/\//i.test(extern) ? extern : '',
    url: anzeigeLink(refnr),
  })
}

async function begriffe(k: Kontext): Promise<Response> {
  const idee = alsObjekt(k.body.idee)
  if (!text(idee.titel, 200)) return fehler(400, 'zu_wenig_angaben', 'Es fehlt der Pfad, für den gesucht werden soll.')
  const roh = await kiJson(BEGRIFFE_PROMPT, {
    idee: { titel: text(idee.titel, 200), a_satz: text(idee.a_satz, 800), stern_satz: text(idee.stern_satz, 800) },
    bisherige: textListe(k.body.bisherige, 80, 10),
  })
  return antwort(200, { begriffe: textListe(roh.begriffe, 60, 6) })
}

async function einordnen(k: Kontext): Promise<Response> {
  const pfad = alsObjekt(k.body.pfad)
  const treffer = Array.isArray(k.body.treffer) ? k.body.treffer.slice(0, 40) : []
  if (!text(pfad.titel, 200) || treffer.length === 0) {
    return fehler(400, 'zu_wenig_angaben', 'Zum Einordnen braucht es einen Pfad und mindestens einen Treffer.')
  }
  const roh = await kiJson(EINORDNEN_PROMPT, {
    pfad: { titel: text(pfad.titel, 200), stern_satz: text(pfad.stern_satz, 800), a_satz: text(pfad.a_satz, 800) },
    staerken: textListe(k.body.staerken, 300, 12),
    grenzen: textListe(k.body.grenzen, 300, 8),
    treffer: treffer.map((eintrag) => {
      const e = alsObjekt(eintrag)
      return {
        refnr: text(e.refnr, 80),
        titel: text(e.titel, 300),
        beruf: text(e.beruf, 200),
        arbeitgeber: text(e.arbeitgeber, 200),
        ort: text(e.ort, 120),
      }
    }),
  })
  return antwort(200, { einordnung: Array.isArray(roh.einordnung) ? roh.einordnung : [] })
}
