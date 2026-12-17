# Bewerbungsmaschine

Web-App, die aus Lebenslauf und Stellenanzeige ein Anschreiben erstellt, Bewerbungen nachverfolgt und bei Berufsorientierung und Gesprächsvorbereitung hilft. Es wird nichts automatisch verschickt: Die App schreibt Entwürfe, du entscheidest.

## Was die App kann

| Bereich | Route | Inhalt |
|---|---|---|
| Tracker | `/` | Alle Bewerbungen mit Status, Frist, nächstem Schritt und Passung |
| Neue Bewerbung | `/neu` | Anzeige als Text, Link oder PDF → Analyse, Anschreiben, Duplikat-Warnung |
| Bewerbung | `/bewerbung/:id` | Editor, einzelne Absätze neu schreiben lassen, Lebenslauf zur Stelle, Download als Word/PDF |
| Lebenslauf | `/lebenslauf` | Lebenslauf-Text (PDF wird im Browser ausgelesen), Ergänzungen, gesetzter Lebenslauf, Unterschrift |
| Karrierecoach | `/coach` | Bild von dir, Richtungen als Strecken, Weltkarte je Ziel |
| Stellensuche | `/stellensuche` | Pfade aus dem Coach und Orte (sucht noch nicht selbst) |
| Gespräch | `/gespraech` | Vorbereitungsplan abhängig von der Zeit bis zum Termin |
| Freigaben | `/freigaben` | Nur Admins: Zugänge freigeben oder sperren |

## Aufbau

- **Frontend:** React 19, TypeScript, Vite, Tailwind 4, React Router (`src/`)
- **Daten und Login:** Supabase (Postgres mit Row Level Security, Magic Link, Storage für Unterschriften)
- **KI:** drei Supabase Edge Functions (`supabase/functions/`), die OpenAI aufrufen. Der OpenAI-Schlüssel liegt nur als Function-Secret vor, nie im Browser.

```
src/
  pages/        Seiten je Route
  components/   Bausteine, bewerbung/ für die Bewerbungsseite
  coach/        Karrierecoach
  gespraech/    Gesprächsvorbereitung
  maschine/     Maschinen-Bild, Drehregler, Ton
  auth/         Login und Zugangsprüfung
  lib/          Supabase-Zugriffe, KI-Aufrufe, Word/PDF, Datum
supabase/
  functions/    bewerbung, lebenslauf, coach, _shared
  migrations/   SQL-Skripte (siehe „Datenbank“)
n8n/            Alte Verträge aus der n8n-Zeit. Die Prompts in den Edge Functions sind maßgeblich.
```

## Einrichten

```bash
npm install
cp .env.example .env.local   # Werte eintragen, siehe Kommentare in der Datei
npm run dev
```

`.env.local` braucht `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` und `VITE_KI_BASE_URL`. Niemals den Service-Role-Key ins Frontend.

Edge Functions deployen und Secrets setzen: siehe [supabase/functions/README.md](supabase/functions/README.md).

Weitere Befehle: `npm run build` (Typprüfung und Build), `npm run lint` (oxlint).

## Datenbank

Die Skripte in `supabase/migrations/` wurden bisher von Hand im SQL-Editor ausgeführt, in der Reihenfolge der Dateinamen.

**Offen:** Die Grundtabellen `profile` und `bewerbungen` samt ihren Policies wurden im Dashboard angelegt und stehen in keiner Migration. Das Schema lässt sich deshalb noch nicht aus dem Repository neu aufbauen. Nachholen mit der Supabase CLI (braucht Docker und das Datenbank-Passwort):

```bash
supabase link --project-ref <projekt-ref>
supabase db pull          # legt eine Migration mit dem aktuellen Stand an
```

Danach die sechs älteren Skripte prüfen: Was die gezogene Migration schon enthält, kann entfallen.

## Zugang

Login per Magic Link. Neue Konten landen mit Status `angefragt` im Wartezimmer und werden unter `/freigaben` freigegeben. Admin ist, wessen E-Mail in der Tabelle `app_admins` steht (siehe Kommentare in `supabase/migrations/20261218_zugang.sql`). Die Edge Functions prüfen die Freigabe vor jedem KI-Aufruf.

## Bekannte Lücken

- Kein Nutzungslimit für KI-Aufrufe je Person
- Keine automatischen Tests, keine CI
- Noch nicht gehostet (läuft lokal)
