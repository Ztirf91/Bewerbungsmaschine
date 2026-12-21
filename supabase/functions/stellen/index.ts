// Edge Function: stellen/suche, stellen/details, stellen/begriffe, stellen/einordnen
// suche fragt zwei Quellen ab und führt die Treffer zusammen:
// - die öffentliche Jobsuche der Bundesagentur für Arbeit (kein eigener Schlüssel nötig)
// - Adzuna, eine Suchmaschine, die viele Portale und Firmenseiten bündelt (nur mit den Secrets ADZUNA_APP_ID und ADZUNA_APP_KEY)
// StepStone, Indeed, LinkedIn und XING bieten keine offene Suche an und sperren automatische Abrufe.
// Für sie baut die App fertige Suchlinks (src/stellen/portale.ts), die Person sucht dort selbst.
// begriffe und einordnen rufen die KI. Gespeichert wird hier nichts.

import { antwort, bediene, fehler, text, textListe, type Kontext } from '../_shared/http.ts'
import { kiJson } from '../_shared/ki.ts'

const JOBSUCHE = 'https://rest.arbeitsagentur.de/jobboerse/jobsuche-service'
/** Öffentliche Kennung der Jobsuche, dokumentiert unter https://github.com/bundesAPI/jobsuche-api */
const KOPF = {
  'X-API-Key': 'jobboerse-jobsuche',
  Accept: 'application/json',
  // Ohne erkennbaren Absender lehnen manche Schutzsysteme Anfragen ab.
  'User-Agent': 'Bewerbungsmaschine/1.0 (private Jobsuche; Kontakt ueber den Betreiber)',
}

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

Sei streng. Ein Treffer ist nicht nah, nur weil ein Wort aus dem Suchbegriff im Titel steht: „Projektkoordinator“ für Logistik oder Vertrieb ist fern, wenn der Pfad um KI-Projekte geht. Maßgeblich ist, ob die Arbeit hinter dem Titel zum Stern des Pfads führt. Im Zweifel mittel statt nah und fern statt mittel.

rang: Wähle die höchstens drei Treffer, für die sich eine Bewerbung am ehesten lohnt, und gib ihnen rang 1, 2 und 3. Alle anderen bekommen rang 0. Nur Treffer mit nah oder mittel dürfen einen Rang bekommen. Gibt es keinen brauchbaren Treffer, bekommt keiner einen Rang; das ist ein ehrliches Ergebnis und besser als ein erzwungener Platz 1. Bei den drei Besten sagt grund in einem Satz, warum gerade dieser.

Gib jede refnr genau einmal zurück, unverändert. Erfinde nichts über die Stelle, was nicht im Titel steht.
Antworte nur mit JSON: { "einordnung": [{ "refnr": "", "naehe": "nah | mittel | fern", "rang": 0, "grund": "" }] }`

bediene({ suche, details, begriffe, einordnen })

function zahl(wert: unknown, standard: number, min: number, max: number): number {
  const n = Math.round(Number(wert))
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : standard
}

function alsObjekt(wert: unknown): Record<string, unknown> {
  return typeof wert === 'object' && wert !== null && !Array.isArray(wert) ? (wert as Record<string, unknown>) : {}
}

/** Die Jobsuche antwortet gelegentlich langsam oder mit 5xx. Dann gibt es eine klare Meldung statt eines Absturzes. */
async function holeJson(
  url: URL,
  zeitlimitMs = 20_000,
): Promise<{ ok: true; daten: Record<string, unknown> } | { ok: false; status: number }> {
  try {
    const res = await fetch(url, { headers: KOPF, signal: AbortSignal.timeout(zeitlimitMs) })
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

interface Treffer {
  refnr: string
  /** Gleiche Stelle, gleiche Kennung: Titel und Arbeitgeber ohne Zusätze. Damit erkennt die App Doppelte. */
  kennung: string
  quelle: 'ba' | 'adzuna' | 'jooble' | 'arbeitnow'
  titel: string
  beruf: string
  arbeitgeber: string
  ort: string
  plz: string
  /** Weitere Orte derselben Stelle, wenn sie an mehreren Standorten ausgeschrieben ist. */
  weitere_orte: string[]
  entfernung: number | null
  veroeffentlicht: string
  eintritt: string
  /** Gehaltsangabe aus der Anzeige, fertig formatiert. Leer, wenn keine genannt ist. */
  gehalt: string
  homeoffice: boolean
  quereinstieg: boolean
  /** Kurzer Auszug aus der Anzeige, falls die Quelle einen liefert. */
  kurz: string
  extern: string
  url: string
}

/** ok = hat geantwortet, fehler = antwortet nicht, aus = nicht eingerichtet. */
type QuellenStand = 'ok' | 'fehler' | 'aus'

interface QuellenErgebnis {
  stand: QuellenStand
  treffer: Treffer[]
  /** So viele Stellen kennt die Quelle zu dieser Suche insgesamt. */
  gesamt: number
  /** true, wenn es über die geholten hinaus weitere gibt. */
  weitere: boolean
}

interface SuchAuftrag {
  was: string
  wo: string
  homeoffice: boolean
  umkreis: number
  tage: number
  seite: number
}

/** Je Aufruf holt die Function so viele Seiten der Bundesagentur, jede mit 100 Stellen. */
const BA_SEITEN = 3
const BA_GROESSE = 100
const ADZUNA_GROESSE = 50

function kennungAus(titel: string, arbeitgeber: string): string {
  const norm = (wert: string) =>
    wert
      .toLowerCase()
      .replace(/\(.*?\)/g, ' ')
      .replace(/\b(m|w|d|x|f|gn|div)\b(\s*[/|*]\s*\b(m|w|d|x|f|gn|div)\b)+/g, ' ')
      .replace(/[^a-z0-9äöüß]+/g, ' ')
      .trim()
  return `${norm(titel)}|${norm(arbeitgeber)}`
}

function mitSchema(adresse: string): string {
  if (!adresse) return ''
  if (/^https?:\/\//i.test(adresse)) return adresse
  return /^[\w-]+(\.[\w-]+)+/.test(adresse) ? `https://${adresse}` : ''
}

function euro(betrag: number): string {
  return Math.round(betrag).toLocaleString('de-DE')
}

/** „55.000 bis 75.000 € im Jahr“ aus den Feldern der Anzeige. Nichts wird geschätzt. */
function gehaltAus(e: Record<string, unknown>): string {
  const von = Number(e.gehaltsspanneVon) || Number(e.festgehalt) || 0
  const bis = Number(e.gehaltsspanneBis) || 0
  if (von <= 0) return ''
  const art = text(e.verguetungsangabe, 40)
  const einheit = art === 'JAHRESGEHALT' ? 'im Jahr' : art === 'MONATSGEHALT' ? 'im Monat' : art === 'STUNDENLOHN' ? 'pro Stunde' : ''
  const betrag = bis > von ? `${euro(von)} bis ${euro(bis)} €` : `${euro(von)} €`
  return `${betrag} ${einheit}`.trim()
}

/** Die Suche der Bundesagentur (Fassung 6): Liste unter `ergebnisliste`, bis zu 100 Stellen je Seite. */
async function sucheBundesagentur(a: SuchAuftrag): Promise<QuellenErgebnis> {
  const treffer: Treffer[] = []
  let gesamt = 0
  let geholt = 0
  const ersteSeite = (a.seite - 1) * BA_SEITEN + 1

  for (let seite = ersteSeite; seite < ersteSeite + BA_SEITEN; seite++) {
    const url = new URL(`${JOBSUCHE}/pc/v6/jobs`)
    url.searchParams.set('angebotsart', '1')
    url.searchParams.set('was', a.was)
    url.searchParams.set('page', String(seite))
    url.searchParams.set('size', String(BA_GROESSE))
    if (!a.homeoffice && a.wo) {
      url.searchParams.set('wo', a.wo)
      url.searchParams.set('umkreis', String(a.umkreis))
    }
    if (a.tage > 0) url.searchParams.set('veroeffentlichtseit', String(a.tage))

    const ergebnis = await holeJson(url, 12_000)
    if (!ergebnis.ok) {
      // Der Status hilft bei der Fehlersuche: 403 heißt meist gesperrt, 0 heißt keine Antwort in der Zeit.
      console.error('jobsuche', ergebnis.status)
      if (seite === ersteSeite) return { stand: 'fehler', treffer: [], gesamt: 0, weitere: false }
      break
    }
    gesamt = zahl(ergebnis.daten.maxErgebnisse, 0, 0, 1_000_000)
    // Ohne Treffer fehlt die Liste ganz. Das ist eine gültige Antwort, kein Fehler.
    const roh = Array.isArray(ergebnis.daten.ergebnisliste)
      ? ergebnis.daten.ergebnisliste
      : Array.isArray(ergebnis.daten.stellenangebote)
        ? ergebnis.daten.stellenangebote
        : []
    geholt = (seite - 1) * BA_GROESSE + roh.length

    for (const eintrag of roh) {
      const e = alsObjekt(eintrag)
      const refnr = text(e.referenznummer, 80) || text(e.refnr, 80)
      const titel = text(e.stellenangebotsTitel, 300) || text(e.titel, 300) || text(e.hauptberuf, 300)
      if (!refnr || !titel) continue
      const homeoffice = e.homeofficemoeglich === true
      // Für „remote“ gibt es in der Suche keinen Filter mehr. Deshalb hier aussortieren.
      if (a.homeoffice && !homeoffice) continue
      const orte = (Array.isArray(e.stellenlokationen) ? e.stellenlokationen : []).map((lokation) => alsObjekt(alsObjekt(lokation).adresse))
      const erster = orte[0] ?? alsObjekt(e.arbeitsort)
      const arbeitgeber = text(e.firma, 200) || text(e.arbeitgeber, 200)
      treffer.push({
        refnr,
        kennung: kennungAus(titel, arbeitgeber),
        quelle: 'ba',
        titel,
        beruf: text(e.hauptberuf, 200) || text(e.beruf, 200),
        arbeitgeber,
        ort: text(erster.ort, 120),
        plz: text(erster.plz, 10),
        weitere_orte: orte.slice(1, 6).map((ort) => text(ort.ort, 120)).filter(Boolean),
        entfernung: Number(e.entfernung) > 0 ? Number(e.entfernung) : null,
        veroeffentlicht:
          text(alsObjekt(e.veroeffentlichungszeitraum).von, 10) ||
          text(e.datumErsteVeroeffentlichung, 10) ||
          text(e.aktuelleVeroeffentlichungsdatum, 10),
        eintritt: text(alsObjekt(e.eintrittszeitraum).von, 10) || text(e.eintrittsdatum, 10),
        gehalt: gehaltAus(e),
        homeoffice,
        quereinstieg: e.quereinstiegGeeignet === true,
        kurz: '',
        extern: mitSchema(text(e.externeURL, 500) || text(e.externeUrl, 500)),
        url: anzeigeLink(refnr),
      })
    }
    if (roh.length < BA_GROESSE || geholt >= gesamt) break
  }
  return { stand: 'ok', treffer, gesamt, weitere: geholt < gesamt }
}

/** Adzuna bündelt Anzeigen vieler Portale und Firmenseiten. Läuft nur, wenn beide Secrets gesetzt sind. */
async function sucheAdzuna(a: SuchAuftrag): Promise<QuellenErgebnis> {
  const id = Deno.env.get('ADZUNA_APP_ID')
  const schluessel = Deno.env.get('ADZUNA_APP_KEY')
  if (!id || !schluessel) return { stand: 'aus', treffer: [], gesamt: 0, weitere: false }

  const url = new URL(`https://api.adzuna.com/v1/api/jobs/de/search/${a.seite}`)
  url.searchParams.set('app_id', id)
  url.searchParams.set('app_key', schluessel)
  url.searchParams.set('results_per_page', String(ADZUNA_GROESSE))
  url.searchParams.set('what', a.homeoffice ? `${a.was} homeoffice` : a.was)
  url.searchParams.set('sort_by', 'date')
  url.searchParams.set('content-type', 'application/json')
  if (!a.homeoffice && a.wo) {
    url.searchParams.set('where', a.wo)
    url.searchParams.set('distance', String(Math.max(1, a.umkreis)))
  }
  if (a.tage > 0) url.searchParams.set('max_days_old', String(a.tage))

  try {
    const res = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(15_000) })
    if (!res.ok) {
      console.error('adzuna', res.status)
      return { stand: 'fehler', treffer: [], gesamt: 0, weitere: false }
    }
    const daten = alsObjekt(await res.json())
    const roh = Array.isArray(daten.results) ? daten.results : []
    const treffer = roh.flatMap((eintrag): Treffer[] => {
      const e = alsObjekt(eintrag)
      const nr = text(String(e.id ?? ''), 60)
      const titel = ohneTags(text(e.title, 300))
      const ziel = text(e.redirect_url, 800)
      if (!nr || !titel || !/^https:\/\//i.test(ziel)) return []
      const arbeitgeber = text(alsObjekt(e.company).display_name, 200)
      const kurz = ohneTags(text(e.description, 600))
      return [
        {
          refnr: `adzuna:${nr}`,
          kennung: kennungAus(titel, arbeitgeber),
          quelle: 'adzuna',
          titel,
          beruf: text(alsObjekt(e.category).label, 200),
          arbeitgeber,
          ort: text(alsObjekt(e.location).display_name, 120),
          plz: '',
          weitere_orte: [],
          entfernung: null,
          veroeffentlicht: text(e.created, 10),
          eintritt: '',
          // Adzuna schätzt Gehälter oft selbst. Deshalb keine Gehaltsangabe aus dieser Quelle.
          gehalt: '',
          homeoffice: /home.?office|remote/i.test(`${titel} ${kurz}`),
          quereinstieg: /quereinst/i.test(`${titel} ${kurz}`),
          kurz,
          extern: '',
          url: ziel,
        },
      ]
    })
    const gesamt = zahl(daten.count, treffer.length, 0, 1_000_000)
    return { stand: 'ok', treffer, gesamt, weitere: a.seite * ADZUNA_GROESSE < gesamt && roh.length >= ADZUNA_GROESSE }
  } catch {
    console.error('adzuna', 0)
    return { stand: 'fehler', treffer: [], gesamt: 0, weitere: false }
  }
}

/**
 * Führt Treffer zusammen und entfernt Doppelte. Dieselbe Stelle steht oft mehrfach da: in beiden Quellen,
 * für mehrere Standorte oder zweimal eingestellt. Es bleibt die Fassung mit Volltext und kürzester Entfernung,
 * die Orte der anderen werden übernommen.
 */
/** Erstes Datum (JJJJ-MM-TT) aus dem, was eine Quelle liefert. Leer, wenn nichts Brauchbares dabei ist. */
function tagAus(wert: unknown): string {
  if (typeof wert === 'number' && Number.isFinite(wert)) return new Date(wert * 1000).toISOString().slice(0, 10)
  const s = text(wert, 40)
  return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : ''
}

function zuAlt(tag: string, tage: number): boolean {
  if (tage <= 0 || !tag) return false
  return tag < new Date(Date.now() - tage * 86_400_000).toISOString().slice(0, 10)
}

/**
 * Jooble: Suchmaschine, die Anzeigen vieler Stellenbörsen und Firmenseiten bündelt. Offizielle Schnittstelle,
 * braucht einen kostenlosen Schlüssel (Secret JOOBLE_API_KEY). Ohne Schlüssel bleibt die Quelle aus.
 * JOOBLE_HOST ist die Länderadresse, zu der der Schlüssel gehört (Vorgabe: de.jooble.org).
 */
async function sucheJooble(a: SuchAuftrag): Promise<QuellenErgebnis> {
  const schluessel = Deno.env.get('JOOBLE_API_KEY')
  if (!schluessel) return { stand: 'aus', treffer: [], gesamt: 0, weitere: false }
  const host = Deno.env.get('JOOBLE_HOST') || 'de.jooble.org'
  if (!/^[a-z0-9.-]+\.jooble\.org$|^jooble\.org$/i.test(host)) return { stand: 'fehler', treffer: [], gesamt: 0, weitere: false }

  try {
    const res = await fetch(`https://${host}/api/${encodeURIComponent(schluessel)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        keywords: a.homeoffice ? `${a.was} homeoffice` : a.was,
        location: a.homeoffice ? '' : a.wo,
        ...(a.homeoffice || !a.wo ? {} : { radius: String(Math.max(0, a.umkreis)) }),
        page: String(a.seite),
      }),
      signal: AbortSignal.timeout(15_000),
    })
    if (!res.ok) {
      console.error('jooble', res.status)
      return { stand: 'fehler', treffer: [], gesamt: 0, weitere: false }
    }
    const daten = alsObjekt(await res.json())
    const roh = Array.isArray(daten.jobs) ? daten.jobs : []
    const treffer = roh.flatMap((eintrag): Treffer[] => {
      const e = alsObjekt(eintrag)
      const nr = text(String(e.id ?? ''), 60)
      const titel = ohneTags(text(e.title, 300))
      const ziel = text(e.link, 800)
      const tag = tagAus(e.updated)
      if (!nr || !titel || !/^https:\/\//i.test(ziel) || zuAlt(tag, a.tage)) return []
      const arbeitgeber = text(e.company, 200)
      const kurz = ohneTags(text(e.snippet, 600))
      return [
        {
          refnr: `jooble:${nr}`,
          kennung: kennungAus(titel, arbeitgeber),
          quelle: 'jooble',
          titel,
          beruf: text(e.type, 200),
          arbeitgeber,
          ort: text(e.location, 120),
          plz: '',
          weitere_orte: [],
          entfernung: null,
          veroeffentlicht: tag,
          eintritt: '',
          gehalt: text(e.salary, 80),
          homeoffice: /home.?office|remote/i.test(`${titel} ${kurz}`),
          quereinstieg: /quereinst/i.test(`${titel} ${kurz}`),
          kurz,
          extern: '',
          url: ziel,
        },
      ]
    })
    const gesamt = zahl(daten.totalCount, treffer.length, 0, 1_000_000)
    return { stand: 'ok', treffer, gesamt, weitere: roh.length >= 20 && a.seite * roh.length < gesamt }
  } catch {
    console.error('jooble', 0)
    return { stand: 'fehler', treffer: [], gesamt: 0, weitere: false }
  }
}

/**
 * Arbeitnow: offene Stellenbörse mit Schwerpunkt Deutschland, viele Tech-, Start-up- und englischsprachige Stellen.
 * Öffentliche Schnittstelle ohne Schlüssel, aber ohne Suche: Sie liefert die neuesten Anzeigen seitenweise.
 * Die Function holt die ersten Seiten, merkt sie sich kurz und sucht selbst darin.
 */
const ARBEITNOW_SEITEN = 2
const ARBEITNOW_HALTBAR_MS = 15 * 60_000
let arbeitnowVorrat: { geholt: number; jobs: Record<string, unknown>[] } | null = null

async function holeArbeitnow(): Promise<Record<string, unknown>[]> {
  if (arbeitnowVorrat && Date.now() - arbeitnowVorrat.geholt < ARBEITNOW_HALTBAR_MS) return arbeitnowVorrat.jobs
  const seiten = await Promise.all(
    Array.from({ length: ARBEITNOW_SEITEN }, async (_, i) => {
      const res = await fetch(`https://www.arbeitnow.com/api/job-board-api?page=${i + 1}`, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(15_000),
      })
      if (!res.ok) throw new Error(String(res.status))
      const daten = alsObjekt(await res.json())
      return Array.isArray(daten.data) ? daten.data.map(alsObjekt) : []
    }),
  )
  const jobs = seiten.flat()
  arbeitnowVorrat = { geholt: Date.now(), jobs }
  return jobs
}

async function sucheArbeitnow(a: SuchAuftrag): Promise<QuellenErgebnis> {
  // Der Vorrat ist eine feste Liste: Es gibt keine zweite Seite.
  if (a.seite > 1) return { stand: 'ok', treffer: [], gesamt: 0, weitere: false }
  try {
    const jobs = await holeArbeitnow()
    const worte = a.was.toLowerCase().split(/[\s/,-]+/).filter((wort) => wort.length > 1)
    const ort = a.wo.toLowerCase()
    const treffer = jobs.flatMap((e): Treffer[] => {
      const nr = text(e.slug, 200)
      const titel = ohneTags(text(e.title, 300))
      const ziel = text(e.url, 800)
      if (!nr || !titel || !/^https:\/\//i.test(ziel)) return []
      const schlagworte = textListe(e.tags, 60, 10)
      const heuhaufen = `${titel} ${schlagworte.join(' ')}`.toLowerCase()
      if (worte.length === 0 || !worte.every((wort) => heuhaufen.includes(wort))) return []
      const remote = e.remote === true
      const wo = text(e.location, 120)
      if (a.homeoffice ? !remote : ort && !wo.toLowerCase().includes(ort)) return []
      const tag = tagAus(e.created_at)
      if (zuAlt(tag, a.tage)) return []
      const arbeitgeber = text(e.company_name, 200)
      const kurz = ohneTags(text(e.description, 4_000)).slice(0, 600)
      return [
        {
          refnr: `arbeitnow:${nr}`,
          kennung: kennungAus(titel, arbeitgeber),
          quelle: 'arbeitnow',
          titel,
          beruf: schlagworte.slice(0, 3).join(', '),
          arbeitgeber,
          ort: wo,
          plz: '',
          weitere_orte: [],
          entfernung: null,
          veroeffentlicht: tag,
          eintritt: '',
          gehalt: '',
          homeoffice: remote,
          quereinstieg: /quereinst/i.test(`${titel} ${kurz}`),
          kurz,
          extern: '',
          url: ziel,
        },
      ]
    })
    return { stand: 'ok', treffer, gesamt: treffer.length, weitere: false }
  } catch {
    console.error('arbeitnow', 0)
    return { stand: 'fehler', treffer: [], gesamt: 0, weitere: false }
  }
}

function ohneDoppelte(liste: Treffer[]): Treffer[] {
  const nachKennung = new Map<string, Treffer>()
  for (const eintrag of liste) {
    const schon = nachKennung.get(eintrag.kennung)
    if (!schon) {
      nachKennung.set(eintrag.kennung, { ...eintrag })
      continue
    }
    const besser =
      (eintrag.quelle === 'ba' && schon.quelle !== 'ba') ||
      (eintrag.quelle === schon.quelle && (eintrag.entfernung ?? 9999) < (schon.entfernung ?? 9999))
    const [bleibt, geht] = besser ? [{ ...eintrag }, schon] : [schon, eintrag]
    const orte = new Set([...bleibt.weitere_orte, geht.ort, ...geht.weitere_orte].filter((ort) => ort && ort !== bleibt.ort))
    bleibt.weitere_orte = [...orte].slice(0, 6)
    bleibt.gehalt ||= geht.gehalt
    bleibt.homeoffice ||= geht.homeoffice
    bleibt.quereinstieg ||= geht.quereinstieg
    if (geht.veroeffentlicht > bleibt.veroeffentlicht) bleibt.veroeffentlicht = geht.veroeffentlicht
    nachKennung.set(eintrag.kennung, bleibt)
  }
  return [...nachKennung.values()]
}

async function suche(k: Kontext): Promise<Response> {
  const was = text(k.body.was, 120)
  const wo = text(k.body.wo, 80)
  if (!was) return fehler(400, 'zu_wenig_angaben', 'Für die Suche braucht es einen Suchbegriff.')

  const auftrag: SuchAuftrag = {
    was,
    wo,
    // „remote“ ist kein Ort: Dann wird deutschlandweit gesucht und auf Stellen mit Homeoffice eingegrenzt.
    homeoffice: /^(remote|home ?office|von zu ?hause)$/i.test(wo),
    umkreis: zahl(k.body.umkreis, 25, 0, 200),
    tage: zahl(k.body.tage, 0, 0, 100),
    seite: zahl(k.body.seite, 1, 1, 20),
  }

  // Alle Quellen gleichzeitig. Fällt eine aus, liefern die anderen trotzdem.
  const [ba, adzuna, jooble, arbeitnow] = await Promise.all([
    sucheBundesagentur(auftrag),
    sucheAdzuna(auftrag),
    sucheJooble(auftrag),
    sucheArbeitnow(auftrag),
  ])

  return antwort(200, {
    // Die Bundesagentur zuerst: Bei Doppelten bleibt ihre Fassung, weil nur sie den Volltext liefert.
    treffer: ohneDoppelte([...ba.treffer, ...adzuna.treffer, ...jooble.treffer, ...arbeitnow.treffer]),
    gesamt: ba.gesamt + adzuna.gesamt + jooble.gesamt + arbeitnow.gesamt,
    weitere: ba.weitere || adzuna.weitere || jooble.weitere,
    quellen: { ba: ba.stand, adzuna: adzuna.stand, jooble: jooble.stand, arbeitnow: arbeitnow.stand },
  })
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
  // Nur die Bundesagentur liefert Volltext. Alle anderen Quellen tragen ihren Namen vor der Nummer.
  if (/^[a-z]+:/.test(refnr)) {
    return fehler(400, 'kein_volltext', 'Zu dieser Anzeige gibt es hier keinen Volltext. Öffne sie und kopier den Text.')
  }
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
  const extern = mitSchema(text(d.externeUrl, 500) || text(d.externeURL, 500) || text(d.allianzpartnerUrl, 500))
  const titel = text(d.stellenangebotsTitel, 300) || text(d.titel, 300)
  const arbeitgeber = text(d.firma, 200) || text(d.arbeitgeber, 200)

  // Kopfzeilen voranstellen, damit die Analyse Firma und Titel sicher findet.
  const kopf = [titel && `Stelle: ${titel}`, arbeitgeber && `Arbeitgeber: ${arbeitgeber}`].filter(Boolean).join('\n')
  return antwort(200, {
    refnr,
    titel,
    arbeitgeber,
    beschreibung: beschreibung ? `${kopf}\n\n${beschreibung}`.trim() : '',
    extern,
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
  const treffer = Array.isArray(k.body.treffer) ? k.body.treffer.slice(0, 60) : []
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
