# KI ohne n8n – Supabase Edge Functions

Die App ruft dieselben Pfade wie früher bei n8n auf:

| Pfad | Function |
|---|---|
| `bewerbung/erstellen`, `bewerbung/neu-schreiben`, `bewerbung/eintragen` (ohne KI) | `bewerbung` |
| `lebenslauf/erstellen`, `lebenslauf/anpassen` | `lebenslauf` |
| `coach/sitzung`, `coach/bild`, `coach/welt-karte`, `coach/pfad`, `coach/pfad-pruefung`, `coach/konflikte`, `coach/gespraech`, `coach/strategie` | `coach` |
| `zugang/melden`, `zugang/entscheiden` | `zugang` |
| `stellen/suche`, `stellen/details`, `stellen/begriffe`, `stellen/einordnen` | `stellen` |
| `gespraech/fragen`, `gespraech/rueckmeldung`, `gespraech/geschichte`, `gespraech/abschrift` | `gespraech` |

`stellen/suche` und `stellen/details` rufen keine KI, sondern die öffentliche Jobsuche der Bundesagentur für Arbeit (`rest.arbeitsagentur.de`, Kennung `jobboerse-jobsuche`, siehe https://github.com/bundesAPI/jobsuche-api). Die Schnittstelle ist nicht offiziell dokumentiert und kann sich ändern. Antwortet sie anders als erwartet, zeigt die Stellensuche eine Meldung, der Rest der App läuft weiter.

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
# optional. Standard ist gpt-6-luna für Analyse, Coach, Lebenslauf, Stellen, Gespräch.
# Das Anschreiben selbst nutzt gpt-6.1-terra.
# supabase secrets set OPENAI_MODEL=gpt-6-luna
# supabase secrets set OPENAI_MODEL_ANSCHREIBEN=gpt-6.1-terra
# supabase secrets set OPENAI_MODEL_ABSCHRIFT=gpt-transcribe
```

Oder im Dashboard: **Project Settings → Edge Functions → Secrets**.

`SUPABASE_URL`, `SUPABASE_ANON_KEY` und `SUPABASE_SERVICE_ROLE_KEY` sind in Functions automatisch da – die musst du nicht setzen.

## 2. Functions deployen

```bash
supabase functions deploy bewerbung
supabase functions deploy lebenslauf
supabase functions deploy coach
supabase functions deploy stellen
supabase functions deploy gespraech
supabase functions deploy zugang
```

`bewerbung` und `coach` müssen nach dem Update vom 18.12.2026 neu deployed werden (Pfad-Zuordnung, Pfad-Prüfung, Rangfolge). Nach dem Modellwechsel auf gpt-6-luna / gpt-6.1-terra alle fünf KI-Functions neu deployen. Nach dem Einbau der Nutzungszählung ebenfalls alle fünf neu deployen: Jeder erfolgreiche KI-Aufruf schreibt Tokens und geschätzte Kosten nach `ki_nutzung`.

`bewerbung` muss nach dem 21.12.2026 neu deployed werden: Fehlt bei einer Bewerbung der Anzeigentext, holt `bewerbung/eintragen` ihn beim Anlegen vom Link, und die neue Route `bewerbung/anzeige-holen` holt ihn für bestehende Bewerbungen nach (beides ohne KI, ohne Tageslimit). Lässt sich die Seite nicht lesen, bleibt das Feld leer.

`gespraech` muss nach dem 21.12.2026 neu deployed werden: Die Route `gespraech/abschrift` wandelt eine eingesprochene Antwort im Probegespräch in Text um (`gpt-transcribe`, abgerechnet nach Minuten, gezählt in `ki_nutzung` und im Tageslimit). Die Aufnahme wird nicht gespeichert und nicht geloggt.

## 3. App umstellen

In `.env.local` `VITE_KI_BASE_URL` setzen (siehe oben), Dev-Server neu starten.

## 4. Testen

1. Eingeloggt „Neue Bewerbung“ mit einer kurzen Test-Anzeige.
2. Bei Fehler: Dashboard → **Edge Functions → Logs**.
3. OpenAI-Guthaben prüfen, wenn die Logs `OpenAI antwortet mit 401/429` zeigen.

## Weitere Quellen für die Stellensuche

Ohne weitere Einrichtung durchsucht `stellen/suche` die Jobsuche der Bundesagentur und Arbeitnow (offene Schnittstelle ohne Schlüssel, ohne eigene Suche: die Function holt die neuesten Anzeigen und sucht selbst darin). Mit einem kostenlosen Zugang bei [Adzuna](https://developer.adzuna.com) kommt eine Suchmaschine dazu, die Anzeigen vieler Portale und Firmenseiten bündelt:

```bash
supabase secrets set ADZUNA_APP_ID=...
supabase secrets set ADZUNA_APP_KEY=...
supabase functions deploy stellen
```

Dasselbe gilt für [Jooble](https://jooble.org/api/about) (Schlüssel per Formular, kostenlos). Die Länderadresse muss zum Schlüssel passen, Vorgabe ist `de.jooble.org`:

```bash
supabase secrets set JOOBLE_API_KEY=...
# nur wenn der Schlüssel zu einer anderen Adresse gehört:
supabase secrets set JOOBLE_HOST=jooble.org
supabase functions deploy stellen
```

Der Aufruf an Jooble ist nach der Dokumentation gebaut und noch nicht mit einem echten Schlüssel geprüft.

Adzuna und Jooble liefern je Anzeige nur einen Auszug. Für die Bewerbung öffnet die Person die Anzeige und fügt den Text selbst ein.

Die Bundesagentur wird über die Fassung 6 ihrer Suche abgefragt (`/pc/v6/jobs`, Liste unter `ergebnisliste`, bis zu 100 Stellen je Seite, geprüft am 20.12.2026). Die ältere Fassung 4 liefert keine Treffer mehr. Ändert die Bundesagentur die Schnittstelle erneut, kommt wieder eine leere Liste: Dann die Feldnamen in `sucheBundesagentur` anpassen.

Antwortet die Bundesagentur nicht, steht der Status in den Logs der Function (`jobsuche 403` = gesperrt, `jobsuche 0` = keine Antwort in der Zeit).

## Freigabe per Mail

Wer sich neu anmeldet, wartet. Du bekommst eine Mail und gibst über den Link darin frei. Dafür:

1. Im SQL-Editor nacheinander ausführen: `supabase/migrations/20261218_zugang.sql`, dann `supabase/migrations/20261218_zugang_mail.sql`. Beide Skripte können mehrfach laufen. Danach die eigene Adresse als Betreiber eintragen (die Adresse, mit der du dich anmeldest). Sie steht bewusst in keiner Datei im Repository:

```sql
insert into public.app_admins (email) values ('deine@mail.de')
  on conflict (email) do nothing;
```

2. Bei [Resend](https://resend.com) ein kostenloses Konto anlegen, **mit derselben E-Mail-Adresse, die in `app_admins` steht**, und einen API-Key erzeugen. Ohne eigene Domain verschickt Resend nur an die Adresse des Kontos. Das reicht hier, weil die Mail nur an dich geht.
3. Secrets setzen:

```bash
supabase secrets set RESEND_API_KEY=re_...
# Eine lange Zufallsfolge, z. B. aus einem Passwort-Generator (mindestens 32 Zeichen). Unterschreibt die Links.
supabase secrets set FREIGABE_SECRET=...
# Optional. Adresse der App für die Links in der Mail. Ohne das Secret gilt https://bewerbungsmaschine.vercel.app.
# Nur setzen, wenn die App woanders läuft, z. B. zum lokalen Testen: http://localhost:5173 (ohne Schrägstrich am Ende).
# supabase secrets set APP_URL=http://localhost:5173
# Optional. Absender der Mail. Braucht eine bei Resend bestätigte Domain. Ohne das Secret: onboarding@resend.dev.
# supabase secrets set FREIGABE_ABSENDER="Bewerbungsmaschine <freigabe@deine-domain.de>"
```

4. `supabase functions deploy zugang`. Die Einstellung `verify_jwt = false` kommt aus `supabase/config.toml`. Wer die Function im Dashboard anlegt, muss dort „Verify JWT“ ausschalten, sonst weist das Gateway den Link aus der Mail ab.
5. Im Dashboard unter **Authentication → Sign In / Providers → Email** muss „Confirm email“ eingeschaltet sein. Wer Betreiber ist, entscheidet allein die E-Mail-Adresse. Ohne Bestätigung könnte sich jemand mit einer fremden Adresse registrieren.

| Secret | Pflicht | Wofür |
|---|---|---|
| `RESEND_API_KEY` | ja | Versand der Mail an den Betreiber |
| `FREIGABE_SECRET` | ja, mindestens 16 Zeichen | Unterschreibt die Links (HMAC-SHA-256 über Konto und Aktion) |
| `APP_URL` | nein | Adresse der App in den Links. Vorgabe: die Adresse auf Vercel |
| `FREIGABE_ABSENDER` | nein | Absender der Mail. Vorgabe: `onboarding@resend.dev` |

Fehlt ein Pflicht-Secret, antwortet `zugang/melden` mit 500 und das Wartezimmer zeigt, dass die Benachrichtigung nicht bestätigt werden konnte. Der Grund steht in den Logs der Function.

Zu derselben Anfrage geht höchstens eine Mail in 24 Stunden raus (Spalte `zugang.gemeldet_am`), auch wenn mehrere Aufrufe gleichzeitig kommen. Scheitert der Versand, wird die Sperre zurückgenommen.

Die Links laufen nicht ab: Mit „Sperren“ aus einer alten Mail lässt sich ein Zugang später wieder entziehen, mit „Freigeben“ wieder erteilen. Deshalb die Mail nicht weiterleiten. Wer `FREIGABE_SECRET` ändert, macht alle alten Links ungültig.

Die Secrets gehören zu Supabase, nicht zu Vercel. Bei Vercel stehen nur die drei `VITE_`-Werte aus `.env.example`.

### Weitere Secrets der gemeinsamen Prüfung

Alle KI-Functions laufen über `_shared/http.ts`: Login, Freigabe, Tageslimit. Zwei Secrets sind dort optional:

```bash
# Höchstbetrag je Person in 24 Stunden, in US-Dollar. Vorgabe 1. Admins sind ausgenommen. 0 schaltet das Limit ab.
# supabase secrets set KI_TAGESLIMIT_USD=1
# Nur diese Herkunft darf die Functions aus dem Browser aufrufen. Vorgabe: jede (*).
# supabase secrets set ERLAUBTE_HERKUNFT=https://bewerbungsmaschine.vercel.app
```

Wer `ERLAUBTE_HERKUNFT` setzt, sperrt damit auch `http://localhost:5173` aus.

## Sicherheit

- Die Function `zugang` läuft ohne Gateway-Prüfung (`verify_jwt = false`), weil der Link aus der Mail ohne Login kommt. Sie prüft selbst: das Login-Token beim Melden, die Unterschrift im Link beim Entscheiden.
- OpenAI-Schlüssel und Service-Role liegen **nur** in Function-Secrets, nie im Frontend.
- Jede Function prüft das Login-Token (`auth.getUser`). Bewerbungen werden mit der `user_id` dieser Person angelegt.
- RLS bleibt an; die Service-Role wird nur zum Anlegen neuer Bewerbungen und zum Schreiben der Nutzungszeilen genutzt.
- Die Tabelle `ki_nutzung` darf der Browser nur lesen. Jede Person sieht die eigenen Zeilen, Admins alle.
