# KI ohne n8n – Supabase Edge Functions

Die App ruft dieselben Pfade wie früher bei n8n auf:

| Pfad | Function |
|---|---|
| `bewerbung/erstellen`, `bewerbung/neu-schreiben` | `bewerbung` |
| `lebenslauf/erstellen`, `lebenslauf/anpassen` | `lebenslauf` |
| `coach/sitzung`, `coach/bild`, `coach/welt-karte` | `coach` |

Basis-URL in `.env.local`:

```
VITE_KI_BASE_URL=https://<dein-projekt-ref>.supabase.co/functions/v1
```

(`VITE_N8N_BASE_URL` funktioniert weiter als Fallback.)

## 1. Secrets setzen

Im Terminal (einmalig, mit [Supabase CLI](https://supabase.com/docs/guides/cli)):

```bash
supabase login
supabase link --project-ref <dein-projekt-ref>

supabase secrets set OPENAI_API_KEY=sk-...
# optional, Standard ist gpt-4.1-mini:
supabase secrets set OPENAI_MODEL=gpt-4.1-mini
```

Oder im Dashboard: **Project Settings → Edge Functions → Secrets**.

`SUPABASE_URL`, `SUPABASE_ANON_KEY` und `SUPABASE_SERVICE_ROLE_KEY` sind in Functions automatisch da – die musst du nicht setzen.

## 2. Functions deployen

```bash
supabase functions deploy bewerbung
supabase functions deploy lebenslauf
supabase functions deploy coach
```

## 3. App umstellen

In `.env.local` `VITE_KI_BASE_URL` setzen (siehe oben), Dev-Server neu starten.

## 4. Testen

1. Eingeloggt „Neue Bewerbung“ mit einer kurzen Test-Anzeige.
2. Bei Fehler: Dashboard → **Edge Functions → Logs**.
3. OpenAI-Guthaben prüfen, wenn die Logs `OpenAI antwortet mit 401/429` zeigen.

## Sicherheit

- OpenAI-Schlüssel und Service-Role liegen **nur** in Function-Secrets, nie im Frontend.
- Jede Function prüft das Login-Token (`auth.getUser`). Bewerbungen werden mit der `user_id` dieser Person angelegt.
- RLS bleibt an; die Service-Role wird nur zum Anlegen neuer Bewerbungen genutzt.
