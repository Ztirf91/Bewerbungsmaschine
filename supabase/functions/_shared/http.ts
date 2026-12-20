// Gemeinsamer Rahmen für alle Edge Functions: CORS, Login-Prüfung, Antworten im vereinbarten Format.
import { createClient, type SupabaseClient, type User } from 'npm:@supabase/supabase-js@2'
import { nutzungSpeicher } from './nutzung.ts'

export const cors = {
  'Access-Control-Allow-Origin': Deno.env.get('ERLAUBTE_HERKUNFT') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

export function antwort(status: number, daten: unknown): Response {
  return new Response(JSON.stringify(daten), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
}

export function fehler(status: number, code: string, meldung: string): Response {
  return antwort(status, { status: 'fehler', code, meldung })
}

/** Bricht eine Route mit einer fertigen Antwort ab, z. B. bei fehlendem Profil. */
export class Abbruch extends Error {
  constructor(public antwort: Response) {
    super('Abbruch')
  }
}

export interface Kontext {
  user: User
  /** Läuft mit dem Token der Person. RLS gilt wie im Browser. */
  db: SupabaseClient
  /** Service-Role. Nur zum Anlegen von Bewerbungen, user_id wird immer selbst gesetzt. */
  admin: SupabaseClient
  body: Record<string, unknown>
}

export type Route = (kontext: Kontext) => Promise<Response>

async function anmelden(req: Request): Promise<Omit<Kontext, 'body'> | null> {
  const kopf = req.headers.get('Authorization') ?? ''
  const token = kopf.startsWith('Bearer ') ? kopf.slice(7) : ''
  if (!token) return null
  const url = Deno.env.get('SUPABASE_URL')!
  const db = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false },
  })
  const { data, error } = await db.auth.getUser(token)
  if (error || !data.user) return null
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
  return { user: data.user, db, admin }
}

/** KI nur für freigegebene Konten – sonst würde jeder Magic-Link Tokens verbrauchen. */
async function pruefeFreigabe(sitzung: Omit<Kontext, 'body'>): Promise<{ ok: true } | { ok: false; antwort: Response }> {
  const email = (sitzung.user.email ?? '').toLowerCase()
  const { data: adminZeile } = await sitzung.admin.from('app_admins').select('email').limit(20)
  const istAdmin = (adminZeile ?? []).some((z) => String(z.email).toLowerCase() === email)
  if (istAdmin) return { ok: true }

  const { data, error } = await sitzung.admin.from('zugang').select('status').eq('user_id', sitzung.user.id).maybeSingle()
  if (error) {
    console.error('zugang', error.message)
    return { ok: false, antwort: fehler(403, 'kein_zugang', 'Dein Zugang ist noch nicht freigegeben.') }
  }
  if (data?.status === 'freigegeben') return { ok: true }
  return {
    ok: false,
    antwort: fehler(403, 'kein_zugang', 'Dein Zugang ist noch nicht freigegeben. Bitte warte auf die Bestätigung.'),
  }
}

/** Der letzte Teil des Pfads wählt die Route: /functions/v1/bewerbung/erstellen → erstellen. */
export function bediene(routen: Record<string, Route>) {
  Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
    if (req.method !== 'POST') return antwort(405, { meldung: 'Nur POST.' })

    const teile = new URL(req.url).pathname.split('/').filter(Boolean)
    const name = teile.pop() ?? ''
    const funktion = teile.pop() ?? ''
    const pfad = funktion ? `${funktion}/${name}` : name
    const route = routen[name]
    // Ohne status: 'fehler', damit die App „Adresse unbekannt“ zeigt und nicht „Bewerbung nicht gefunden“.
    if (!route) return antwort(404, { meldung: `Unbekannter Pfad: ${name}` })

    const sitzung = await anmelden(req)
    if (!sitzung) return fehler(401, 'nicht_angemeldet', 'Bitte neu anmelden.')

    const freigabe = await pruefeFreigabe(sitzung)
    if (!freigabe.ok) return freigabe.antwort

    let body: unknown
    try {
      body = await req.json()
    } catch {
      return fehler(400, 'ungueltig', 'Die Anfrage war kein gültiges JSON.')
    }
    if (typeof body !== 'object' || body === null) return fehler(400, 'ungueltig', 'Die Anfrage war leer.')

    try {
      return await nutzungSpeicher.run(
        { userId: sitzung.user.id, email: sitzung.user.email ?? '', admin: sitzung.admin, pfad },
        () => route({ ...sitzung, body: body as Record<string, unknown> }),
      )
    } catch (e) {
      if (e instanceof Abbruch) return e.antwort
      // Nur die technische Meldung loggen, nie Inhalte aus Lebenslauf oder Anzeige.
      console.error(name, e instanceof Error ? e.message : 'unbekannter Fehler')
      return fehler(502, 'ki_fehler', 'Der KI-Aufruf ist fehlgeschlagen. Bitte noch einmal versuchen.')
    }
  })
}

export function text(wert: unknown, max = 20_000): string {
  return typeof wert === 'string' ? wert.trim().slice(0, max) : ''
}

export function textListe(wert: unknown, max = 500, anzahl = 20): string[] {
  if (!Array.isArray(wert)) return []
  return wert.map((eintrag) => text(eintrag, max)).filter(Boolean).slice(0, anzahl)
}

/** Profil der angemeldeten Person. Ohne Lebenslauf-Text gibt es nichts, worauf die KI sich stützen kann. */
export async function ladeProfil(kontext: Kontext) {
  const { data, error } = await kontext.db
    .from('profile')
    .select('vollname, cv_text, zusatz')
    .eq('user_id', kontext.user.id)
    .maybeSingle()
  if (error) throw new Error(`Profil: ${error.message}`)
  const cv = text(data?.cv_text, 12_000)
  if (!cv) throw new Abbruch(fehler(400, 'kein_profil', 'Bitte zuerst im Menü Lebenslauf deinen Lebenslauf hinterlegen.'))
  return { vollname: text(data?.vollname, 200), cv, zusatz: text(data?.zusatz, 4_000) }
}
