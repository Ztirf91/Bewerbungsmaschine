// Edge Function: zugang/melden und zugang/entscheiden
// melden: Eine neue Person wartet auf Freigabe → Mail an den Betreiber mit zwei Links (freigeben, sperren).
// entscheiden: Der Betreiber öffnet den Link aus der Mail und bestätigt. Erst dann ändert sich der Status.
//
// Diese Function läuft ohne die Freigabe-Prüfung aus _shared/http.ts: Wer anfragt, ist ja noch nicht freigegeben.
// Die KI wird hier nie aufgerufen.
//
// Secrets: RESEND_API_KEY, FREIGABE_SECRET. Optional: FREIGABE_ABSENDER und APP_URL (Vorgabe: die Adresse auf Vercel).

import { createClient } from 'npm:@supabase/supabase-js@2'
import { antwort, cors, fehler, text } from '../_shared/http.ts'

/** So lange gibt es zu derselben Anfrage keine zweite Mail. */
const MAIL_ABSTAND_MS = 24 * 60 * 60 * 1000
const AKTIONEN = ['freigeben', 'sperren'] as const
type Aktion = (typeof AKTIONEN)[number]

function adminClient() {
  return createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  })
}

/**
 * Unterschrift für einen Link aus der Mail. Nur wer FREIGABE_SECRET kennt, kann sie erzeugen:
 * Deshalb reicht der Link als Nachweis, dass er aus der Mail an den Betreiber stammt.
 */
async function unterschrift(userId: string, aktion: Aktion): Promise<string> {
  const geheim = Deno.env.get('FREIGABE_SECRET')
  if (!geheim || geheim.length < 16) throw new Error('Secret FREIGABE_SECRET fehlt oder ist zu kurz')
  const kodierer = new TextEncoder()
  const schluessel = await crypto.subtle.importKey('raw', kodierer.encode(geheim), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const roh = await crypto.subtle.sign('HMAC', schluessel, kodierer.encode(`${userId}.${aktion}`))
  return [...new Uint8Array(roh)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

/** Vergleich ohne frühen Abbruch, damit die Dauer nichts über die richtige Unterschrift verrät. */
function gleich(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let unterschied = 0
  for (let i = 0; i < a.length; i++) unterschied |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return unterschied === 0
}

function html(wert: string): string {
  return wert.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/**
 * Adresse der App für die Links in der Mail. Ohne Secret APP_URL gilt die feste Adresse auf Vercel.
 * Bewusst nicht aus der Anfrage abgeleitet: Sonst könnte jemand die Links auf eine fremde Seite lenken
 * und dort die Unterschrift für die eigene Freigabe abgreifen.
 */
const APP_ADRESSE = 'https://bewerbungsmaschine.vercel.app'

async function link(userId: string, aktion: Aktion): Promise<string> {
  const basis = (Deno.env.get('APP_URL') || APP_ADRESSE).replace(/\/$/, '')
  const parameter = new URLSearchParams({ u: userId, a: aktion, s: await unterschrift(userId, aktion) })
  return `${basis}/freigabe?${parameter}`
}

async function sendeMail(an: string[], betreff: string, inhaltHtml: string, inhaltText: string): Promise<boolean> {
  const schluessel = Deno.env.get('RESEND_API_KEY')
  if (!schluessel) throw new Error('Secret RESEND_API_KEY fehlt')
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${schluessel}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: Deno.env.get('FREIGABE_ABSENDER') ?? 'Bewerbungsmaschine <onboarding@resend.dev>',
      to: an,
      subject: betreff,
      html: inhaltHtml,
      text: inhaltText,
    }),
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null)
  // Keine Antwort (Zeitüberschreitung, Netz) zählt wie eine Absage, damit melden() die Belegung zurücknimmt.
  if (!res?.ok) console.error('resend', res?.status ?? 'keine Antwort')
  return res?.ok === true
}

/** Die angemeldete Person meldet sich im Wartezimmer. Der Betreiber bekommt höchstens eine Mail am Tag dazu. */
async function melden(req: Request): Promise<Response> {
  const kopf = req.headers.get('Authorization') ?? ''
  const token = kopf.startsWith('Bearer ') ? kopf.slice(7) : ''
  if (!token) return fehler(401, 'nicht_angemeldet', 'Bitte neu anmelden.')
  const admin = adminClient()
  const { data: nutzer, error: loginFehler } = await admin.auth.getUser(token)
  if (loginFehler || !nutzer.user) return fehler(401, 'nicht_angemeldet', 'Bitte neu anmelden.')

  const { data: zeile, error } = await admin
    .from('zugang')
    .select('email, status, angefragt_am, gemeldet_am')
    .eq('user_id', nutzer.user.id)
    .maybeSingle()
  if (error) throw new Error(`zugang: ${error.message}`)
  if (!zeile || zeile.status !== 'angefragt') return antwort(200, { gemeldet: false })
  if (zeile.gemeldet_am && Date.now() - Date.parse(zeile.gemeldet_am) < MAIL_ABSTAND_MS) {
    return antwort(200, { gemeldet: true })
  }

  const { data: admins, error: adminFehler } = await admin.from('app_admins').select('email').limit(5)
  if (adminFehler) throw new Error(`app_admins: ${adminFehler.message}`)
  const an = (admins ?? []).map((eintrag) => String(eintrag.email)).filter((adresse) => adresse.includes('@'))
  if (an.length === 0) throw new Error('In app_admins steht keine E-Mail-Adresse')

  // Die Mail erst für sich belegen, dann verschicken. Jede der beiden Änderungen trifft höchstens einmal:
  // Kommen mehrere Aufrufe gleichzeitig, verschickt nur einer. Sonst ließe sich die Grenze von einer Mail am Tag umgehen.
  const jetzt = new Date().toISOString()
  const userId = nutzer.user.id
  const belege = () => admin.from('zugang').update({ gemeldet_am: jetzt }).eq('user_id', userId).eq('status', 'angefragt')
  let { data: belegt, error: belegFehler } = await belege().is('gemeldet_am', null).select('user_id')
  if (!belegFehler && !belegt?.length) {
    const grenze = new Date(Date.now() - MAIL_ABSTAND_MS).toISOString()
    ;({ data: belegt, error: belegFehler } = await belege().lt('gemeldet_am', grenze).select('user_id'))
  }
  if (belegFehler) throw new Error(`zugang: ${belegFehler.message}`)
  if (!belegt?.length) return antwort(200, { gemeldet: true })

  const wer = String(zeile.email)
  const freigeben = await link(nutzer.user.id, 'freigeben')
  const sperren = await link(nutzer.user.id, 'sperren')
  const knopf = 'display:inline-block;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:600'
  const ok = await sendeMail(
    an,
    `Bewerbungsmaschine: ${wer} möchte Zugang`,
    `<div style="font-family:Arial,sans-serif;font-size:15px;color:#16201f;line-height:1.5">
      <p><strong>${html(wer)}</strong> hat sich bei der Bewerbungsmaschine angemeldet und wartet auf deine Freigabe.</p>
      <p>Ohne Freigabe kann die Person die App nicht nutzen und keine KI-Aufrufe auslösen.</p>
      <p>
        <a href="${html(freigeben)}" style="${knopf};background:#1f6f6b;color:#ffffff">Freigeben</a>
        &nbsp;
        <a href="${html(sperren)}" style="${knopf};background:#ffffff;color:#16201f;border:1px solid #999999">Sperren</a>
      </p>
      <p style="font-size:13px;color:#555555">Die Links öffnen eine Seite, auf der du noch einmal bestätigst. Sie bleiben gültig:
      Mit „Sperren“ aus dieser Mail kannst du den Zugang auch später wieder entziehen. Leite die Mail nicht weiter.</p>
    </div>`,
    `${wer} hat sich bei der Bewerbungsmaschine angemeldet und wartet auf deine Freigabe.\n\nFreigeben: ${freigeben}\n\nSperren: ${sperren}\n\nDie Links bleiben gültig. Leite die Mail nicht weiter.`,
  )
  if (!ok) {
    // Belegung zurücknehmen, damit der nächste Versuch wieder eine Mail auslösen darf.
    await admin.from('zugang').update({ gemeldet_am: zeile.gemeldet_am ?? null }).eq('user_id', userId).eq('gemeldet_am', jetzt)
    return fehler(502, 'mail_fehler', 'Die Mail an den Betreiber konnte nicht verschickt werden.')
  }
  return antwort(200, { gemeldet: true })
}

/**
 * Aus dem Link in der Mail. Ohne `bestaetigt` wird nur gezeigt, um wen es geht.
 * So löst ein Mailprogramm, das Links vorab öffnet, keine Freigabe aus.
 */
async function entscheiden(body: Record<string, unknown>): Promise<Response> {
  const userId = text(body.u, 60)
  const aktion = text(body.a, 20) as Aktion
  const gegeben = text(body.s, 100)
  if (!/^[0-9a-f-]{36}$/i.test(userId) || !AKTIONEN.includes(aktion) || !gegeben) {
    return fehler(400, 'link_ungueltig', 'Der Link ist unvollständig. Bitte den Link aus der Mail noch einmal öffnen.')
  }
  if (!gleich(gegeben, await unterschrift(userId, aktion))) {
    return fehler(403, 'link_ungueltig', 'Der Link ist nicht gültig.')
  }

  const admin = adminClient()
  const { data: zeile, error } = await admin.from('zugang').select('email, status').eq('user_id', userId).maybeSingle()
  if (error) throw new Error(`zugang: ${error.message}`)
  if (!zeile) return fehler(404, 'nicht_gefunden', 'Zu diesem Link gibt es kein Konto mehr.')

  if (body.bestaetigt !== true) return antwort(200, { email: zeile.email, status: zeile.status, aktion, erledigt: false })

  const status = aktion === 'freigeben' ? 'freigegeben' : 'gesperrt'
  const { error: schreibFehler } = await admin
    .from('zugang')
    .update({ status, entschieden_am: new Date().toISOString() })
    .eq('user_id', userId)
  if (schreibFehler) throw new Error(`zugang: ${schreibFehler.message}`)
  return antwort(200, { email: zeile.email, status, aktion, erledigt: true })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return antwort(405, { meldung: 'Nur POST.' })
  const name = new URL(req.url).pathname.split('/').filter(Boolean).pop() ?? ''
  try {
    if (name === 'melden') return await melden(req)
    if (name === 'entscheiden') {
      const body: unknown = await req.json().catch(() => null)
      if (typeof body !== 'object' || body === null) return fehler(400, 'ungueltig', 'Die Anfrage war leer.')
      return await entscheiden(body as Record<string, unknown>)
    }
    return antwort(404, { meldung: `Unbekannter Pfad: ${name}` })
  } catch (e) {
    console.error(name, e instanceof Error ? e.message : 'unbekannter Fehler')
    return fehler(500, 'zugang_fehler', 'Das hat nicht geklappt. Der Grund steht in den Logs der Function „zugang“.')
  }
})
