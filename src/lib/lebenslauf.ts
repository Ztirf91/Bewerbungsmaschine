import type { LebenslaufAusbildung, LebenslaufDokument, LebenslaufStation, LebenslaufVorlage, Profil } from '../types'
import { LEBENSLAUF_VORLAGEN } from '../types'
import { dateiname } from './brief'
import { kiBasisUrl, kiHeader, KI_FEHLT } from './kiBasis'
import { ladeBewerbung, ladeProfil, speichereBewerbungsLebenslauf, supabase } from './supabase'

const ZEITLIMIT_MS = 180_000

export type LebenslaufErgebnis =
  | { art: 'ok'; dokument: LebenslaufDokument }
  | { art: 'eingabe'; meldung: string }
  | { art: 'nicht_angemeldet' }
  | { art: 'fehler'; titel: string; ursache: string; tipp: string }

function texte(wert: unknown, maxAnzahl: number, maxLaenge: number): string[] {
  if (!Array.isArray(wert)) return []
  return wert
    .filter((eintrag): eintrag is string => typeof eintrag === 'string')
    .map((eintrag) => eintrag.trim().slice(0, maxLaenge))
    .filter(Boolean)
    .slice(0, maxAnzahl)
}

function feld(roh: Record<string, unknown>, name: string, max: number): string {
  const wert = roh[name]
  return typeof wert === 'string' ? wert.trim().slice(0, max) : ''
}

function alsStation(wert: unknown): LebenslaufStation | null {
  if (typeof wert !== 'object' || wert === null) return null
  const roh = wert as Record<string, unknown>
  const station: LebenslaufStation = {
    von: feld(roh, 'von', 24),
    bis: feld(roh, 'bis', 24),
    rolle: feld(roh, 'rolle', 120),
    arbeitgeber: feld(roh, 'arbeitgeber', 120),
    ort: feld(roh, 'ort', 80),
    punkte: texte(roh.punkte, 4, 220),
  }
  if (!station.rolle && !station.arbeitgeber) return null
  return station
}

function alsAusbildung(wert: unknown): LebenslaufAusbildung | null {
  if (typeof wert !== 'object' || wert === null) return null
  const roh = wert as Record<string, unknown>
  const ausbildung: LebenslaufAusbildung = {
    von: feld(roh, 'von', 24),
    bis: feld(roh, 'bis', 24),
    abschluss: feld(roh, 'abschluss', 120),
    stelle: feld(roh, 'stelle', 120),
    ort: feld(roh, 'ort', 80),
  }
  if (!ausbildung.abschluss && !ausbildung.stelle) return null
  return ausbildung
}

export const PROFIL_MAX = 380

/** Nur #rrggbb gilt als Farbe. Alles andere wird verworfen, weil der Wert in CSS und in die Word-Datei wandert. */
function alsFarbe(wert: unknown): string | undefined {
  return typeof wert === 'string' && /^#[0-9a-f]{6}$/i.test(wert) ? wert.toLowerCase() : undefined
}

/** Setzt oder entfernt die selbst gewählte Farbe. */
export function mitFarbe(dokument: LebenslaufDokument, farbe: string | undefined): LebenslaufDokument {
  const neu = { ...dokument }
  delete neu.farbe
  if (farbe) neu.farbe = farbe
  return neu
}

/** Kontrast einer Farbe zu weißer Schrift (WCAG). Ab 4,5 ist kleine weiße Schrift darauf gut lesbar. */
export function kontrastZuWeiss(farbe: string): number {
  const kanal = (stelle: number) => {
    const wert = parseInt(farbe.slice(stelle, stelle + 2), 16) / 255
    return wert <= 0.03928 ? wert / 12.92 : ((wert + 0.055) / 1.055) ** 2.4
  }
  const helligkeit = 0.2126 * kanal(1) + 0.7152 * kanal(3) + 0.0722 * kanal(5)
  return 1.05 / (helligkeit + 0.05)
}

function alsVorlage(wert: unknown): LebenslaufVorlage {
  return LEBENSLAUF_VORLAGEN.find((vorlage) => vorlage === wert) ?? 'klassisch'
}

/** Ein Absatz, höchstens drei kurze Sätze. Längere Antworten werden am Satzende gekürzt. */
export function kurzerAbsatz(text: string): string {
  const sauber = text.replace(/\s+/g, ' ').trim()
  if (sauber.length <= PROFIL_MAX) return sauber
  const stueck = sauber.slice(0, PROFIL_MAX + 1)
  const satzende = Math.max(stueck.lastIndexOf('. '), stueck.lastIndexOf('! '), stueck.lastIndexOf('? '))
  if (satzende >= 80) return stueck.slice(0, satzende + 1).trim()
  const leer = stueck.lastIndexOf(' ')
  return (leer > 80 ? stueck.slice(0, leer) : stueck.slice(0, PROFIL_MAX)).trim()
}

/** Macht aus der n8n-Antwort oder der Datenbank eine Fassung, oder null wenn sie unbrauchbar ist. */
export function alsLebenslauf(wert: unknown): LebenslaufDokument | null {
  if (typeof wert !== 'object' || wert === null) return null
  const roh = wert as Record<string, unknown>
  const stationen = Array.isArray(roh.stationen) ? roh.stationen.map(alsStation).filter((s) => s !== null) : []
  const ausbildung = Array.isArray(roh.ausbildung) ? roh.ausbildung.map(alsAusbildung).filter((s) => s !== null) : []
  if (stationen.length === 0 && ausbildung.length === 0) return null
  const farbe = alsFarbe(roh.farbe)
  return {
    ...(farbe ? { farbe } : {}),
    kurzprofil: kurzerAbsatz(feld(roh, 'kurzprofil', 2000)),
    stationen: stationen.slice(0, 8),
    ausbildung: ausbildung.slice(0, 6),
    kenntnisse: texte(roh.kenntnisse, 16, 80),
    sprachen: texte(roh.sprachen, 8, 40),
    vorlage: alsVorlage(roh.vorlage),
  }
}

export function zeitraum(von: string, bis: string): string {
  if (von && bis) return `${von} – ${bis}`
  return von || bis
}

/** „lebenslauf_Name_12.12.2026.docx“ – ohne Umlaute, mit heutigem Datum. */
export function lebenslaufDateiname(name: string, endung: 'docx' | 'pdf'): string {
  return dateiname('lebenslauf', name, endung)
}

export function lebenslaufKontakt(profil: Pick<Profil, 'strasse' | 'plz_ort' | 'telefon' | 'kontakt_email'> | null): string {
  return [profil?.strasse, profil?.plz_ort, profil?.telefon, profil?.kontakt_email]
    .map((teil) => teil?.trim())
    .filter(Boolean)
    .join('  ·  ')
}

async function leseJson(antwort: Response): Promise<unknown> {
  try {
    return await antwort.json()
  } catch {
    return null
  }
}

async function rufeLebenslauf(
  pfad: string,
  nutzdaten: unknown,
  vertrag: string,
  nurProfiltext = false,
): Promise<LebenslaufErgebnis> {
  const basisUrl = kiBasisUrl()
  if (!basisUrl) {
    return { art: 'fehler', ...KI_FEHLT }
  }

  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) return { art: 'nicht_angemeldet' }

  const abbruch = new AbortController()
  const timer = setTimeout(() => abbruch.abort(), ZEITLIMIT_MS)
  let antwort: Response
  try {
    antwort = await fetch(`${basisUrl}/${pfad}`, {
      method: 'POST',
      headers: kiHeader(token),
      body: JSON.stringify(nutzdaten),
      signal: abbruch.signal,
    })
  } catch (fehler) {
    if (fehler instanceof DOMException && fehler.name === 'AbortError') {
      return {
        art: 'fehler',
        titel: 'Das hat zu lange gedauert.',
        ursache: 'Der KI-Dienst hat nach 3 Minuten noch nicht geantwortet.',
        tipp: 'In ein paar Minuten noch einmal versuchen. Der Text im Lebenslauf bleibt unverändert.',
      }
    }
    return {
      art: 'fehler',
      titel: 'Der KI-Dienst ist nicht erreichbar.',
      ursache: 'Entweder ist die Internetverbindung weg, oder die Edge Function ist nicht erreichbar bzw. noch nicht deployed.',
      tipp: `Internetverbindung prüfen. Vertrag: n8n/${vertrag}.`,
    }
  } finally {
    clearTimeout(timer)
  }

  const inhalt = await leseJson(antwort)
  if (antwort.status === 200 && nurProfiltext) {
    return {
      art: 'ok',
      dokument: { kurzprofil: kurzprofilAus(inhalt), stationen: [], ausbildung: [], kenntnisse: [], sprachen: [] },
    }
  }
  if (antwort.status === 200) {
    const roh = inhalt as { lebenslauf?: unknown } | null
    const dokument = alsLebenslauf(roh?.lebenslauf)
    if (dokument) return { art: 'ok', dokument }
    return {
      art: 'fehler',
      titel: 'Die Antwort hatte nicht die erwartete Form.',
      ursache: 'Die KI hat geantwortet, aber ohne Stationen oder Ausbildung in der vereinbarten Form.',
      tipp: `Noch einmal versuchen. Wenn es wieder passiert: Edge-Function-Logs prüfen. Vertrag: n8n/${vertrag}.`,
    }
  }
  if (antwort.status === 401) return { art: 'nicht_angemeldet' }
  if (antwort.status === 400) {
    const f = inhalt as { meldung?: string } | null
    return { art: 'eingabe', meldung: f?.meldung ?? 'Dafür braucht es den Lebenslauf-Text.' }
  }
  if (antwort.status === 404) {
    return {
      art: 'fehler',
      titel: 'Der KI-Dienst kennt diese Adresse nicht.',
      ursache: `Die Function „${pfad}“ ist vermutlich noch nicht deployed oder die Adresse in .env.local stimmt nicht.`,
      tipp: `Deploy prüfen (supabase/functions/README.md). Vertrag: n8n/${vertrag}.`,
    }
  }
  return {
    art: 'fehler',
    titel: 'Beim Erstellen ist etwas schiefgegangen.',
    ursache: `Der KI-Dienst hat mit Fehler ${antwort.status} geantwortet.`,
    tipp: 'Noch einmal versuchen. Der Text im Lebenslauf bleibt unverändert.',
  }
}

/** Ein Aufruf für die allgemeine Fassung. n8n speichert nichts. */
export function erstelleLebenslauf(cvText: string, zusatz: string) {
  return rufeLebenslauf('lebenslauf/erstellen', { cv_text: cvText, zusatz }, 'lebenslauf.md')
}

function kurzprofilAus(inhalt: unknown): string {
  if (typeof inhalt !== 'object' || inhalt === null) return ''
  const roh = inhalt as { kurzprofil?: unknown; lebenslauf?: unknown }
  if (typeof roh.kurzprofil === 'string') return kurzerAbsatz(roh.kurzprofil)
  if (typeof roh.lebenslauf === 'object' && roh.lebenslauf !== null) {
    const text = (roh.lebenslauf as { kurzprofil?: unknown }).kurzprofil
    if (typeof text === 'string') return kurzerAbsatz(text)
  }
  return ''
}

const PROFIL_VON_HAND = 600

function ohneSpalte(message: string): boolean {
  return /lebenslauf_json|42703|PGRST204/i.test(message)
}

/**
 * Speichert den Absatz oben an dieser Bewerbung. Stationen bleiben die Fassung aus dem Menü Lebenslauf.
 */
export async function speichereProfiltext(bewerbungId: string, userId: string, text: string) {
  const { profil } = await ladeProfil(userId)
  const basis = alsLebenslauf(profil?.lebenslauf_json)
  if (!basis) {
    return {
      art: 'hinweis' as const,
      text: 'Lege zuerst im Menü Lebenslauf eine Fassung an. Danach kannst du den Profiltext hier ändern.',
    }
  }
  const dokument: LebenslaufDokument = {
    ...basis,
    kurzprofil: text.replace(/\s+/g, ' ').trim().slice(0, PROFIL_VON_HAND),
  }
  const gespeichert = await speichereBewerbungsLebenslauf(bewerbungId, dokument)
  if (gespeichert.error) {
    return {
      art: 'hinweis' as const,
      text: ohneSpalte(gespeichert.error.message)
        ? 'Für den Profiltext fehlt noch die Spalte in der Datenbank (Datei supabase/migrations/20261212_bewerbung_lebenslauf.sql).'
        : 'Der Profiltext ließ sich nicht speichern. Bitte noch einmal versuchen.',
    }
  }
  return { art: 'ok' as const, dokument }
}

/**
 * Schreibt den Absatz oben neu, passend zur Ausschreibung. Ein Kommentar sagt, was anders werden soll.
 * Stationen bleiben. Der Text im Menü Lebenslauf bleibt stehen.
 */
export async function passeLebenslaufFuerBewerbung(
  bewerbungId: string,
  userId: string,
  vorgabe?: { kurzprofil?: string; kommentar?: string },
) {
  const [{ profil }, { bewerbung }] = await Promise.all([ladeProfil(userId), ladeBewerbung(bewerbungId)])
  const basis = alsLebenslauf(profil?.lebenslauf_json)
  if (!basis) {
    return {
      art: 'hinweis' as const,
      text: 'Lege zuerst im Menü Lebenslauf eine Fassung an. Danach kannst du den Profiltext hier neu schreiben lassen.',
    }
  }
  const cv = profil?.cv_text?.trim() ?? ''
  if (cv.length < 40) {
    return { art: 'hinweis' as const, text: 'Im Lebenslauf steht zu wenig Text, um den Profiltext neu zu schreiben.' }
  }
  const kommentar = vorgabe?.kommentar?.trim() ?? ''
  const ergebnis = await rufeLebenslauf(
    'lebenslauf/anpassen',
    {
      cv_text: cv.slice(0, 12_000),
      zusatz: (profil?.zusatz ?? '').trim(),
      kurzprofil: (vorgabe?.kurzprofil ?? basis.kurzprofil).replace(/\s+/g, ' ').trim().slice(0, PROFIL_VON_HAND),
      ...(kommentar ? { kommentar: kommentar.slice(0, 500) } : {}),
      firma: bewerbung?.firma ?? '',
      stelle: bewerbung?.stelle ?? '',
      job_text: (bewerbung?.job_text ?? '').trim().slice(0, 8_000),
    },
    'lebenslauf-anpassen.md',
    true,
  )
  if (ergebnis.art === 'nicht_angemeldet') return { art: 'nicht_angemeldet' as const }
  if (ergebnis.art !== 'ok') {
    const text = ergebnis.art === 'eingabe' ? ergebnis.meldung : `${ergebnis.titel} ${ergebnis.ursache} ${ergebnis.tipp}`
    return { art: 'hinweis' as const, text }
  }
  if (!ergebnis.dokument.kurzprofil) {
    return {
      art: 'hinweis' as const,
      text: 'Der Profiltext ließ sich nicht neu schreiben. Deine Vorlage bleibt stehen.',
    }
  }
  const dokument: LebenslaufDokument = { ...basis, kurzprofil: ergebnis.dokument.kurzprofil }
  const gespeichert = await speichereBewerbungsLebenslauf(bewerbungId, dokument)
  if (gespeichert.error) {
    return {
      art: 'hinweis' as const,
      text: ohneSpalte(gespeichert.error.message)
        ? 'Für den Profiltext fehlt noch die Spalte in der Datenbank (Datei supabase/migrations/20261212_bewerbung_lebenslauf.sql).'
        : 'Der neue Profiltext ließ sich nicht speichern. Bitte noch einmal versuchen.',
    }
  }
  return { art: 'ok' as const, dokument }
}

/**
 * Schreibt den Absatz oben auf dem Lebenslauf für eine berufliche Richtung statt für eine Ausschreibung.
 * Gespeichert wird hier nichts: Der Text kommt zurück und die Person übernimmt ihn am Pfad.
 */
export async function schreibeProfiltextFuerZiel(
  userId: string,
  ziel: { titel: string; stern_satz: string; welt_satz: string; etappen: string[] },
  bisher: string,
): Promise<{ art: 'ok'; text: string } | { art: 'hinweis'; text: string } | { art: 'nicht_angemeldet' }> {
  const { profil } = await ladeProfil(userId)
  const basis = alsLebenslauf(profil?.lebenslauf_json)
  const cv = profil?.cv_text?.trim() ?? ''
  if (cv.length < 40) {
    return { art: 'hinweis', text: 'Dafür braucht es deinen Lebenslauf. Hinterlege ihn zuerst im Menü Lebenslauf.' }
  }
  const ergebnis = await rufeLebenslauf(
    'lebenslauf/anpassen',
    {
      cv_text: cv.slice(0, 12_000),
      zusatz: (profil?.zusatz ?? '').trim(),
      kurzprofil: (bisher || basis?.kurzprofil || '').replace(/\s+/g, ' ').trim().slice(0, PROFIL_VON_HAND),
      kommentar: 'Es gibt keine Ausschreibung. Schreib den Absatz für die berufliche Richtung in job_text.',
      firma: '',
      stelle: ziel.titel,
      job_text: [
        `Berufliche Richtung: ${ziel.titel}`,
        ziel.stern_satz && `Ziel: ${ziel.stern_satz}`,
        ziel.welt_satz && `Was diese Arbeit verlangt und welchen Bedarf sie deckt: ${ziel.welt_satz}`,
        ziel.etappen.length > 0 && `Geplante Etappen: ${ziel.etappen.join('; ')}`,
      ]
        .filter(Boolean)
        .join('\n'),
    },
    'lebenslauf-anpassen.md',
    true,
  )
  if (ergebnis.art === 'nicht_angemeldet') return { art: 'nicht_angemeldet' }
  if (ergebnis.art !== 'ok') {
    return { art: 'hinweis', text: ergebnis.art === 'eingabe' ? ergebnis.meldung : `${ergebnis.titel} ${ergebnis.ursache}` }
  }
  if (!ergebnis.dokument.kurzprofil) return { art: 'hinweis', text: 'Der Profiltext ließ sich nicht schreiben. Bitte noch einmal versuchen.' }
  return { art: 'ok', text: ergebnis.dokument.kurzprofil }
}

export async function speichereLebenslauf(userId: string, dokument: LebenslaufDokument) {
  const { error } = await supabase
    .from('profile')
    .update({ lebenslauf_json: dokument, aktualisiert_am: new Date().toISOString() })
    .eq('user_id', userId)
  return { error }
}
