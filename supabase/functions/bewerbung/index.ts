// Edge Function: bewerbung/erstellen, bewerbung/neu-schreiben und bewerbung/eintragen
// eintragen legt eine Bewerbung von Hand an, ohne KI: für alles, was außerhalb der App abgeschickt wurde.
// Ersetzt die n8n-Workflows. Verträge: CLAUDE.md §5 und n8n/anschreiben.md

import {
  Abbruch,
  antwort,
  bediene,
  fehler,
  ladeProfil,
  text,
  textListe,
  type Kontext,
} from '../_shared/http.ts'
import { kiJson, modellAnschreiben } from '../_shared/ki.ts'
import {
  ABSATZ_PROMPT,
  ANALYSE_PROMPT,
  alsAnschreiben,
  BRIEF_PROMPT,
  findeFloskeln,
  kreativText,
  setzeZusammen,
  type AnschreibenTeile,
  zaehleWoerter,
} from '../_shared/anschreiben.ts'

bediene({
  erstellen: erstelle,
  'neu-schreiben': neuSchreiben,
  eintragen: trageEin,
  'anzeige-holen': holeAnzeige,
})

const STATUS_ERLAUBT = ['Entwurf', 'Beworben', 'Interview', 'Absage', 'Zusage', 'Zurückgezogen']
const KANAL_ERLAUBT = ['Portal', 'E-Mail', 'Initiativ', 'Empfehlung']

/**
 * Trägt eine Bewerbung von Hand ein. Kein KI-Aufruf, kein Anschreiben.
 * Angelegt wird wie bei erstellen mit der Service-Role, die user_id setzt die Function selbst.
 */
async function trageEin(k: Kontext): Promise<Response> {
  const firma = text(k.body.firma, 200)
  const stelle = text(k.body.stelle, 200)
  if (!firma || !stelle) return fehler(400, 'zu_wenig_angaben', 'Firma und Stelle braucht es mindestens.')

  if (k.body.trotz_duplikat !== true) {
    const frueher = await findeDuplikat(k, firma, stelle)
    if (frueher) return antwort(409, { status: 'duplikat', frueher })
  }

  const status = STATUS_ERLAUBT.includes(text(k.body.status, 20)) ? text(k.body.status, 20) : 'Beworben'
  const kanal = text(k.body.kanal, 20)
  const jobUrl = text(k.body.job_url, 2_000)
  const termin = text(k.body.interview_termin, 40)
  const pfadId = await eigenerPfad(k, text(k.body.pfad_id, 60))
  // Ohne eingefügten Text: die Anzeige vom Link holen, solange sie noch online ist. Klappt das nicht, bleibt das Feld leer.
  const jobText = text(k.body.job_text, 30_000) || (await versucheAnzeigenText(jobUrl))

  const { data, error } = await k.admin
    .from('bewerbungen')
    .insert({
      user_id: k.user.id,
      firma,
      stelle,
      ort: text(k.body.ort, 200) || null,
      job_url: /^https?:\/\//i.test(jobUrl) ? jobUrl : null,
      job_text: jobText || null,
      bewerbungsfrist: datumOderNull(k.body.bewerbungsfrist),
      status,
      // Ohne Datum setzt der Trigger beim Status „Beworben“ das heutige.
      beworben_am: datumOderNull(k.body.beworben_am),
      kanal: KANAL_ERLAUBT.includes(kanal) ? kanal : null,
      interview_termin: termin && !Number.isNaN(Date.parse(termin)) ? new Date(termin).toISOString() : null,
      notizen: text(k.body.notizen, 4_000) || null,
      ...(pfadId ? { pfad_id: pfadId } : {}),
    })
    .select('id')
    .single()

  if (error || !data) throw new Error(`Speichern: ${error?.message ?? 'keine id'}`)
  return antwort(200, { status: 'ok', bewerbung_id: data.id })
}

/**
 * Holt die Anzeige einer bestehenden Bewerbung nachträglich vom gespeicherten Link. Kein KI-Aufruf.
 * Gelesen und geschrieben wird mit dem Token der Person, fremde Bewerbungen sind wegen RLS nicht erreichbar.
 */
async function holeAnzeige(k: Kontext): Promise<Response> {
  const id = text(k.body.bewerbung_id, 60)
  if (!/^[0-9a-f-]{36}$/i.test(id)) return fehler(404, 'nicht_gefunden', 'Diese Bewerbung gibt es nicht (mehr).')
  const { data, error } = await k.db.from('bewerbungen').select('job_url, job_text').eq('id', id).maybeSingle()
  if (error) throw new Error(`Bewerbung: ${error.message}`)
  if (!data) return fehler(404, 'nicht_gefunden', 'Diese Bewerbung gibt es nicht (mehr).')

  const vorhanden = text(data.job_text, 30_000)
  if (vorhanden) return antwort(200, { status: 'ok', job_text: vorhanden })

  const jobText = await versucheAnzeigenText(text(data.job_url, 2_000))
  if (!jobText) {
    return fehler(400, 'url_nicht_lesbar', 'Die Anzeige ließ sich vom Link nicht lesen. Bitte den Text von Hand einfügen.')
  }
  // Nur füllen, wenn das Feld noch leer ist: Ein inzwischen eingefügter Text wird nicht überschrieben.
  const { error: schreibFehler } = await k.db.from('bewerbungen').update({ job_text: jobText }).eq('id', id).or('job_text.is.null,job_text.eq.')
  if (schreibFehler) throw new Error(`Speichern: ${schreibFehler.message}`)
  return antwort(200, { status: 'ok', job_text: jobText })
}

async function erstelle(k: Kontext): Promise<Response> {
  const jobUrl = text(k.body.job_url, 2_000)
  let jobText = text(k.body.job_text, 30_000)
  const hinweise = text(k.body.hinweise, 4_000)
  const kreativitaet = Number(k.body.kreativitaet) || 3
  const trotzDuplikat = k.body.trotz_duplikat === true
  // Erst prüfen, dann schreiben: Ohne Anschreiben kostet die Bewerbung nur die Analyse.
  const nurPruefen = k.body.nur_pruefen === true

  if (!jobText && !jobUrl) {
    return fehler(400, 'keine_anzeige', 'Bitte Stellenanzeige als Text oder URL angeben.')
  }

  if (!jobText && jobUrl) {
    jobText = await holeAnzeigenText(jobUrl)
  }
  if (jobText.length < 80) {
    return fehler(400, 'zu_wenig_angaben', 'Die Anzeige ist zu kurz. Bitte den Volltext einfügen.')
  }

  const profil = await ladeProfil(k)
  const pfadId = await eigenerPfad(k, text(k.body.pfad_id, 60))

  const analyse = await kiJson(ANALYSE_PROMPT, {
    heute: new Date().toISOString().slice(0, 10),
    stellenanzeige: jobText.slice(0, 12_000),
    lebenslauf: profil.cv,
    ergaenzungen: profil.zusatz,
  })

  const eckdaten = alsObjekt(analyse.eckdaten)
  const passungsplan = alsObjekt(analyse.passungsplan)
  const firma = text(eckdaten.firma, 200) || 'Unbekannte Firma'
  const stelle = text(eckdaten.stelle, 200) || 'Stelle'

  if (!trotzDuplikat) {
    const frueher = await findeDuplikat(k, firma, stelle)
    if (frueher) {
      return antwort(409, { status: 'duplikat', frueher })
    }
  }

  if (nurPruefen) {
    // Wünsche vom Formular aufheben, damit sie beim Schreiben wieder da sind.
    const wuensche = text(k.body.hinweise_roh, 4_000)
    if (wuensche) passungsplan.hinweise = wuensche
    const { data, error } = await k.admin
      .from('bewerbungen')
      .insert({
        user_id: k.user.id,
        firma,
        stelle,
        ort: text(eckdaten.ort, 200) || null,
        job_url: jobUrl || null,
        job_text: jobText,
        bewerbungsfrist: datumOderNull(eckdaten.bewerbungsfrist),
        status: 'Entwurf',
        profiltyp: text(passungsplan.profiltyp, 40) || null,
        kreativitaet: String(kreativitaet),
        eckdaten,
        passungsplan,
        ...(pfadId ? { pfad_id: pfadId } : {}),
      })
      .select('id')
      .single()
    if (error || !data) throw new Error(`Speichern: ${error?.message ?? 'keine id'}`)
    return antwort(200, { status: 'ok', bewerbung_id: data.id, eckdaten, anschreiben: null, qualitaet: null })
  }

  const coach = await ladeCoachKontext(k, pfadId)

  let brief = await schreibeBrief({
    jobText,
    profil,
    eckdaten,
    passungsplan,
    hinweise,
    kreativitaet,
    coach,
  })
  const floskeln = findeFloskeln(brief)
  if (floskeln.length > 0) {
    brief = await schreibeBrief({
      jobText,
      profil,
      eckdaten,
      passungsplan,
      hinweise: `${hinweise}\n\nVermeide diese Treffer aus dem ersten Entwurf: ${floskeln.join(', ')}`,
      kreativitaet,
      vorher: brief,
    })
  }

  const anschreiben = setzeZusammen(brief)
  const { data, error } = await k.admin
    .from('bewerbungen')
    .insert({
      user_id: k.user.id,
      firma,
      stelle,
      ort: text(eckdaten.ort, 200) || null,
      job_url: jobUrl || null,
      job_text: jobText,
      bewerbungsfrist: datumOderNull(eckdaten.bewerbungsfrist),
      status: 'Entwurf',
      betreff: brief.betreff,
      anschreiben,
      anschreiben_json: brief,
      profiltyp: text(passungsplan.profiltyp, 40) || null,
      kreativitaet: String(kreativitaet),
      eckdaten,
      passungsplan,
      // Nur mitschicken, wenn gesetzt: So klappt das Anlegen auch, solange die Spalte pfad_id noch fehlt.
      ...(pfadId ? { pfad_id: pfadId } : {}),
    })
    .select('id')
    .single()

  if (error || !data) throw new Error(`Speichern: ${error?.message ?? 'keine id'}`)

  return antwort(200, {
    status: 'ok',
    bewerbung_id: data.id,
    eckdaten: {
      firma,
      stelle,
      ort: text(eckdaten.ort, 200),
      bewerbungsfrist: text(eckdaten.bewerbungsfrist, 40),
      ansprechperson: text(eckdaten.ansprechperson, 200),
      anrede: text(eckdaten.anrede, 200),
      ansprache: text(eckdaten.ansprache, 10) || 'Sie',
    },
    passung: {
      profiltyp: text(passungsplan.profiltyp, 40),
      passung: text(passungsplan.passung, 20),
      kernbotschaft: text(passungsplan.kernbotschaft, 500),
      luecken: textListe(passungsplan.luecken, 300, 12),
    },
    anschreiben: brief,
    qualitaet: { woerter: zaehleWoerter(anschreiben), floskeln: findeFloskeln(brief) },
  })
}

/**
 * Die Bewerbung wird mit der Service-Role angelegt. Deshalb hier prüfen, dass der Pfad der Person gehört:
 * Die Abfrage läuft mit ihrem Token, fremde Zeilen sieht sie wegen RLS nicht.
 */
async function eigenerPfad(k: Kontext, pfadId: string): Promise<string | null> {
  if (!/^[0-9a-f-]{36}$/i.test(pfadId)) return null
  const { data } = await k.db.from('coach_ideen').select('id').eq('id', pfadId).maybeSingle()
  return data?.id ?? null
}

async function neuSchreiben(k: Kontext): Promise<Response> {
  if (k.body.modus === 'absaetze') return umschreibeAbsaetze(k)

  const bewerbungId = text(k.body.bewerbung_id, 80)
  if (!bewerbungId) return fehler(400, 'zu_wenig_angaben', 'Es fehlt die Bewerbung.')

  const kreativitaet = Number(k.body.kreativitaet) || 3
  const wuensche = text(k.body.wuensche, 4_000)
  const profil = await ladeProfil(k)
  const bewerbung = await ladeBewerbung(k, bewerbungId)

  const eckdaten = alsObjekt(bewerbung.eckdaten)
  const passungsplan = alsObjekt(bewerbung.passungsplan)
  // Entscheidungen aus dem Schritt „Prüfen“: Umgang je Lücke und selbst nachgetragene Belege.
  const planGeaendert = uebernehmeEntscheidungen(passungsplan, k.body)
  const coach = await ladeCoachKontext(k, await pfadDerBewerbung(k, bewerbungId))
  const hatBrief = Boolean(text(alsObjekt(bewerbung.anschreiben_json).haupttext, 50))

  let brief = await schreibeBrief({
    jobText: text(bewerbung.job_text, 30_000),
    profil,
    eckdaten,
    passungsplan,
    hinweise: wuensche,
    kreativitaet,
    coach,
    ...(hatBrief ? { bisher: alsObjekt(bewerbung.anschreiben_json) } : {}),
  })
  const floskeln = findeFloskeln(brief)
  if (floskeln.length > 0) {
    brief = await schreibeBrief({
      jobText: text(bewerbung.job_text, 30_000),
      profil,
      eckdaten,
      passungsplan,
      hinweise: `${wuensche}\n\nVermeide diese Treffer aus dem ersten Entwurf: ${floskeln.join(', ')}`,
      kreativitaet,
      coach,
      ...(hatBrief ? { bisher: alsObjekt(bewerbung.anschreiben_json) } : {}),
      vorher: brief,
    })
  }

  const anschreiben = setzeZusammen(brief)
  const { error } = await k.db
    .from('bewerbungen')
    .update({
      betreff: brief.betreff,
      anschreiben,
      anschreiben_json: brief,
      kreativitaet: String(kreativitaet),
      ...(planGeaendert ? { passungsplan } : {}),
    })
    .eq('id', bewerbungId)
    .eq('user_id', k.user.id)

  if (error) throw new Error(`Aktualisieren: ${error.message}`)

  return antwort(200, {
    status: 'ok',
    bewerbung_id: bewerbungId,
    anschreiben: brief,
    qualitaet: { woerter: zaehleWoerter(anschreiben), floskeln: findeFloskeln(brief) },
  })
}

async function umschreibeAbsaetze(k: Kontext): Promise<Response> {
  const bewerbungId = text(k.body.bewerbung_id, 80)
  const aenderungen = Array.isArray(k.body.aenderungen) ? k.body.aenderungen : []
  if (!bewerbungId || aenderungen.length === 0) {
    return fehler(400, 'keine_angabe', 'Bitte mindestens einen Absatz mit Wunsch markieren.')
  }

  const profil = await ladeProfil(k)
  const bewerbung = await ladeBewerbung(k, bewerbungId)

  const roh = await kiJson(
    ABSATZ_PROMPT,
    {
      eckdaten: alsObjekt(bewerbung.eckdaten),
      passungsplan: alsObjekt(bewerbung.passungsplan),
      lebenslauf: profil.cv.slice(0, 8_000),
      coach_kontext: await ladeCoachKontext(k, await pfadDerBewerbung(k, bewerbungId)),
      anschreiben_aktuell: text(k.body.anschreiben_aktuell, 8_000),
      aenderungen: aenderungen.slice(0, 8).map((a) => {
        const o = alsObjekt(a)
        return {
          nr: Number(o.nr) || 0,
          text: text(o.text, 2_000),
          wunsch: text(o.wunsch, 1_000),
        }
      }),
    },
    70_000,
    modellAnschreiben(),
  )

  const liste = Array.isArray(roh.absaetze) ? roh.absaetze : []
  const absaetze = liste
    .map((eintrag) => {
      const o = alsObjekt(eintrag)
      return {
        nr: Number(o.nr) || 0,
        text: text(o.text, 2_000),
        ...(text(o.leitsatz, 300) ? { leitsatz: text(o.leitsatz, 300) } : {}),
      }
    })
    .filter((a) => a.nr > 0 && a.text)

  if (absaetze.length === 0) throw new Error('Keine Absätze in der KI-Antwort')

  return antwort(200, { status: 'ok', bewerbung_id: bewerbungId, absaetze })
}

async function schreibeBrief(eingabe: {
  jobText: string
  profil: { vollname: string; cv: string; zusatz: string }
  eckdaten: Record<string, unknown>
  passungsplan: Record<string, unknown>
  hinweise: string
  kreativitaet: number
  coach?: Record<string, unknown> | null
  bisher?: Record<string, unknown>
  vorher?: AnschreibenTeile
}): Promise<AnschreibenTeile> {
  const roh = await kiJson(
    BRIEF_PROMPT,
    {
      kreativitaet: kreativText(eingabe.kreativitaet),
      hinweise: eingabe.hinweise,
      eckdaten: eingabe.eckdaten,
      passungsplan: eingabe.passungsplan,
      lebenslauf: eingabe.profil.cv.slice(0, 10_000),
      ergaenzungen: eingabe.profil.zusatz,
      // Volltext gekürzt – die Analyse trägt die Kernpunkte schon.
      stellenanzeige_kurz: eingabe.jobText.slice(0, 4_000),
      absender_name: eingabe.profil.vollname,
      coach_kontext: eingabe.coach ?? null,
      bisheriges_anschreiben: eingabe.bisher ?? null,
      erster_entwurf_mit_floskeln: eingabe.vorher ?? null,
    },
    70_000,
    modellAnschreiben(),
  )
  const teile = alsAnschreiben(roh, eingabe.profil.vollname)
  if (!teile) throw new Error('Anschreiben unvollständig')
  return teile
}

/**
 * Was der Karrierecoach über die Person weiß, als leiser Hintergrund fürs Anschreiben:
 * der Merkzettel aus dem Gespräch und, wenn die Bewerbung zu einem Pfad gehört, dessen Ziel.
 * Fehlt etwas (Tabelle, Spalte, Inhalt), gibt es einfach weniger oder null. Nie ein Fehler.
 */
async function ladeCoachKontext(k: Kontext, pfadId: string | null): Promise<Record<string, unknown> | null> {
  const kontext: Record<string, unknown> = {}
  try {
    const { data } = await k.db.from('coach_gespraech').select('merkzettel').eq('user_id', k.user.id).maybeSingle()
    const merkzettel = text(data?.merkzettel, 2_500)
    if (merkzettel) kontext.merkzettel = merkzettel
  } catch {
    // Ohne Coach-Gespräch bleibt es beim Lebenslauf.
  }
  if (pfadId) {
    try {
      const { data } = await k.db.from('coach_ideen').select('*').eq('id', pfadId).maybeSingle()
      const pfad = alsObjekt(data)
      const ziel = {
        titel: text(pfad.titel, 200),
        wohin: text(pfad.stern_satz, 500),
        warum: text(pfad.weil, 500),
        hypothese: text(pfad.hypothese, 500),
      }
      if (ziel.titel) kontext.pfad = ziel
    } catch {
      // Pfad nicht lesbar: dann ohne.
    }
  }
  return Object.keys(kontext).length > 0 ? kontext : null
}

const UMGANG = ['ueberbruecken', 'ansprechen', 'weglassen']

/**
 * Schreibt die Entscheidungen der Person in den Passungsplan. Gibt true zurück, wenn etwas mitkam.
 * Nur Lücken und Anforderungen, die es im Plan gibt, sonst könnte man der KI beliebigen Text unterschieben.
 */
function uebernehmeEntscheidungen(plan: Record<string, unknown>, body: Record<string, unknown>): boolean {
  let geaendert = false
  if (Array.isArray(body.luecken_plan)) {
    const bekannt = textListe(plan.luecken, 400, 12)
    plan.luecken_plan = body.luecken_plan
      .map((eintrag) => alsObjekt(eintrag))
      .map((o) => ({
        luecke: text(o.luecke, 400),
        umgang: UMGANG.includes(text(o.umgang, 20)) ? text(o.umgang, 20) : 'ueberbruecken',
        beleg: text(o.beleg, 600),
      }))
      .filter((o) => bekannt.includes(o.luecke))
      .slice(0, 12)
    geaendert = true
  }
  if (Array.isArray(body.eigene_belege)) {
    const zuordnung = Array.isArray(plan.zuordnung) ? plan.zuordnung.map((z) => text(alsObjekt(z).anforderung, 400)) : []
    plan.eigene_belege = body.eigene_belege
      .map((eintrag) => alsObjekt(eintrag))
      .map((o) => ({ anforderung: text(o.anforderung, 400), beleg: text(o.beleg, 600) }))
      .filter((o) => o.beleg && zuordnung.includes(o.anforderung))
      .slice(0, 12)
    geaendert = true
  }
  return geaendert
}

/** Eigene Abfrage, damit das Schreiben auch klappt, solange die Spalte pfad_id noch fehlt. */
async function pfadDerBewerbung(k: Kontext, id: string): Promise<string | null> {
  try {
    const { data } = await k.db.from('bewerbungen').select('pfad_id').eq('id', id).eq('user_id', k.user.id).maybeSingle()
    return text((data as { pfad_id?: unknown } | null)?.pfad_id, 60) || null
  } catch {
    return null
  }
}

async function ladeBewerbung(k: Kontext, id: string) {
  const { data, error } = await k.db
    .from('bewerbungen')
    .select('id, job_text, eckdaten, passungsplan, anschreiben_json')
    .eq('id', id)
    .eq('user_id', k.user.id)
    .maybeSingle()
  if (error) throw new Error(`Bewerbung: ${error.message}`)
  if (!data) throw new Abbruch(fehler(404, 'nicht_gefunden', 'Diese Bewerbung wurde nicht gefunden.'))
  return data
}

async function findeDuplikat(k: Kontext, firma: string, stelle: string) {
  // firma_norm / stelle_norm sind generierte Spalten – Vergleich über Lowercase ohne Sonderzeichen.
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9äöüß]+/gi, '')
  const firmaN = norm(firma)
  const stelleN = norm(stelle)
  if (!firmaN || !stelleN) return null

  const { data, error } = await k.db
    .from('bewerbungen')
    .select('id, firma, stelle, erstellt_am, status, firma_norm, stelle_norm')
    .eq('user_id', k.user.id)
    .order('erstellt_am', { ascending: false })
    .limit(50)

  if (error) throw new Error(`Duplikat: ${error.message}`)
  const treffer = (data ?? []).find(
    (z) => text(z.firma_norm) === firmaN && text(z.stelle_norm) === stelleN,
  )
  if (!treffer) return null
  return {
    id: treffer.id,
    firma: treffer.firma,
    stelle: treffer.stelle,
    erstellt_am: treffer.erstellt_am,
    status: treffer.status,
  }
}

/** Rechner im eigenen Netz haben als Ziel nichts verloren. Erlaubt sind nur öffentliche Webadressen. */
function oeffentlicheAdresse(url: string): boolean {
  try {
    const ziel = new URL(url)
    if (ziel.protocol !== 'http:' && ziel.protocol !== 'https:') return false
    const host = ziel.hostname.toLowerCase()
    if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) return false
    // IP-Adressen statt Namen: keine Stellenanzeige, aber ein üblicher Weg in interne Netze.
    return !/^[\d.]+$/.test(host) && !host.includes(':')
  } catch {
    return false
  }
}

/**
 * Wie holeAnzeigenText, aber ohne Fehlermeldung: Liefert '' zurück, wenn die Seite blockiert, fehlt
 * oder zu wenig Text hergibt, um eine Anzeige zu sein.
 */
async function versucheAnzeigenText(url: string): Promise<string> {
  if (!oeffentlicheAdresse(url)) return ''
  try {
    const roh = await holeAnzeigenText(url, 10_000)
    return roh.length >= 400 ? roh : ''
  } catch {
    return ''
  }
}

async function holeAnzeigenText(url: string, zeitlimitMs = 20_000): Promise<string> {
  let res: Response
  try {
    res = await fetch(url, {
      headers: { 'User-Agent': 'Bewerbungsmaschine/1.0 (Stellenanzeige lesen)' },
      redirect: 'follow',
      signal: AbortSignal.timeout(zeitlimitMs),
    })
  } catch {
    throw new Abbruch(
      fehler(400, 'url_nicht_lesbar', 'Die Seite blockiert den Abruf. Bitte den Anzeigentext per Copy & Paste einfügen.'),
    )
  }
  if (!res.ok) {
    throw new Abbruch(
      fehler(400, 'url_nicht_lesbar', 'Die Seite ließ sich nicht lesen. Bitte den Anzeigentext per Copy & Paste einfügen.'),
    )
  }
  const html = await res.text()
  const roh = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
  if (roh.length < 80) {
    throw new Abbruch(
      fehler(400, 'url_nicht_lesbar', 'Aus der Seite kam kaum Text. Bitte den Anzeigentext per Copy & Paste einfügen.'),
    )
  }
  return roh.slice(0, 30_000)
}

function alsObjekt(wert: unknown): Record<string, unknown> {
  return typeof wert === 'object' && wert !== null && !Array.isArray(wert)
    ? (wert as Record<string, unknown>)
    : {}
}

function datumOderNull(wert: unknown): string | null {
  const s = text(wert, 40)
  // ISO-Datum oder deutsches Datum mit Punkten
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s
  const m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/)
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
  return null
}
