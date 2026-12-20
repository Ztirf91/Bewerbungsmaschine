# Bewerbungsmaschine

Web-App für die ganze Jobsuche: Berufsorientierung nach Tim Urbans „How to Pick a Career“, Festlegen auf bis zu drei Pfade, Stellensuche je Pfad, Anschreiben und Lebenslauf zur Stelle, Bewerbungs-Tracker und Gesprächsvorbereitung mit Probegespräch. Es wird nichts automatisch verschickt: Die App schreibt Entwürfe, du entscheidest.

## Was die App kann

| Bereich | Route | Inhalt |
|---|---|---|
| Tracker | `/` | Alle Bewerbungen mit Status, Frist, nächstem Schritt, Passung und Pfad (Filter je Pfad) |
| Neue Bewerbung | `/neu` | Anzeige als Text, Link oder PDF → Analyse, Anschreiben, Duplikat-Warnung, Zuordnung zum Pfad |
| Bewerbung | `/bewerbung/:id` | Editor, einzelne Absätze neu schreiben lassen, Lebenslauf zur Stelle, Download als Word/PDF |
| Lebenslauf | `/lebenslauf` | Fünf Formate zur Auswahl und Vorschau, Profilfoto, Lebenslauf-Text (PDF wird im Browser ausgelesen), Ergänzungen, gesetzter Lebenslauf, Unterschrift |
| Karrierecoach | `/coach` | Offenes Gespräch mit dem Coach (mit Merkzettel als Gedächtnis), Bild von dir, freiwillige Rangfolge der Wünsche, Richtungen als Strecken, Weltkarte je Ziel, bis zu drei Pfade mit Hypothese, Test, Abbruchkriterium und Pfad-Prüfung |
| Stellensuche | `/stellensuche` | Sucht je Pfad in der Jobsuche der Bundesagentur für Arbeit, ordnet Treffer ein, übergibt die Anzeige an „Neue Bewerbung“ |
| Gespräch | `/gespraech` | Vorbereitungsplan, Probegespräch mit Rückmeldung, Beispielgeschichten, Nachbereitung |
| Nutzung | `/nutzung` | Tokens und geschätzte Kosten der eigenen KI-Aufrufe. Admins sehen alle Nutzer. |

## Aufbau

- **Frontend:** React 19, TypeScript, Vite, Tailwind 4, React Router (`src/`)
- **Daten und Login:** Supabase (Postgres mit Row Level Security, Magic Link, Storage für Unterschriften)
- **KI:** fünf Supabase Edge Functions (`supabase/functions/`), die OpenAI aufrufen. Standardmodell `gpt-6-luna`, fürs Anschreiben `gpt-6.1-terra`. Der OpenAI-Schlüssel liegt nur als Function-Secret vor, nie im Browser.
- **Stellen:** Die Function `stellen` fragt die öffentliche Jobsuche der Bundesagentur für Arbeit ab (kein eigener Schlüssel).

```
src/
  pages/        Seiten je Route
  components/   Bausteine, bewerbung/ für die Bewerbungsseite
  coach/        Karrierecoach (Bild, Rangfolge, Zielpool, Pfade)
  stellen/      Stellensuche: Aufrufe und gespeicherte Orte
  gespraech/    Gesprächsvorbereitung, Probegespräch, Beispielgeschichten, Nachbereitung
  maschine/     Maschinen-Bild, Drehregler, Ton
  auth/         Login und Zugangsprüfung
  lib/          Supabase-Zugriffe, KI-Aufrufe, Word/PDF, Datum
supabase/
  functions/    bewerbung, lebenslauf, coach, stellen, gespraech, _shared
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

Danach die älteren Skripte prüfen: Was die gezogene Migration schon enthält, kann entfallen.

`20261218_ziele_strategie.sql` ergänzt Etappen (Strategie) und den Profiltext je Ziel und hebt die Obergrenze der Pfade von drei auf sechs. `20261218_coach_gespraech.sql` legt die Tabelle für das offene Gespräch mit dem Coach und seinen Merkzettel an. `20261218_zugang_mail.sql` gehört zur Freigabe per Mail. `20261220_ki_nutzung.sql` speichert Tokens und geschätzte Kosten je KI-Aufruf. `20261220_profilfoto.sql` legt den privaten Speicher für das Profilfoto an.

`20261218_pfade_stellen_gespraech.sql` bringt Pfade, die Zuordnung Bewerbung → Pfad, gespeicherte Suchorte, Probegespräch, Nachbereitung und Beispielgeschichten. Solange das Skript fehlt, laufen Tracker, Coach und Gesprächsplan wie bisher. Die neuen Teile zeigen dann einen Hinweis.

## Der rote Faden

1. **Karrierecoach:** Bild von dir im Gespräch, auf Wunsch mit Rangfolge der Wünsche. Daraus Richtungen, die besten kommen in den Zielpool.
2. **Ziele und Pfade:** Der Coach entwickelt als Sparringspartner Ziele mit einer Strategie dahin (Etappen von Punkt A zum Stern, sichtbar auf der Sternkarte). Mindestens eins, drei als Richtwert, höchstens sechs Pfade. Jeder Pfad hat eine Hypothese, einen günstigen Test, ein Abbruchkriterium, ein Prüfdatum und auf Wunsch einen eigenen Profiltext für den Lebenslauf.
3. **Stellensuche:** Je Pfad Suchbegriffe und Orte, Treffer aus der Jobsuche der Bundesagentur.
4. **Bewerbung:** Anschreiben und Lebenslauf zur Stelle. Die Bewerbung zählt auf ihren Pfad.
5. **Gespräch:** Plan, Probegespräch, Beispielgeschichten, Nachbereitung.
6. **Pfad-Prüfung:** Alle vier Wochen oder nach einer Rückmeldung: weiter, anpassen oder beenden. Die KI liefert eine Lesart, die Entscheidung trifft die Person.

## Zugang

Neue Konten legen E-Mail und ein eigenes Passwort fest und landen mit Status `angefragt` im Wartezimmer. Die Freigabe durch den Betreiber braucht es nur einmal. Danach meldet sich die Person mit diesem Passwort an, ohne neuen Link und ohne zweite Freigabe. Wer noch kein Passwort hat, kann weiter einen Login-Link anfordern oder über „Passwort vergessen“ eines setzen. Der Betreiber bestätigt auf einer Seite, die in keinem Menü steht (`/freigabe`). Die Edge Functions prüfen die Freigabe vor jedem KI-Aufruf.

Die Mail geht an die Adressen in der Tabelle `app_admins` (siehe Kommentare in `supabase/migrations/20261218_zugang.sql`). Einrichtung der Mail: [supabase/functions/README.md](supabase/functions/README.md), Abschnitt „Freigabe per Mail“.

## Bekannte Lücken

- Die Stellensuche kennt nur die Jobsuche der Bundesagentur für Arbeit. Stellen, die nur auf Firmenseiten oder anderen Portalen stehen, fehlen.
- Die Einordnung der Treffer stützt sich auf Titel, Arbeitgeber und Ort, nicht auf den Anzeigentext.
- Antworten im Probegespräch werden getippt, nicht gesprochen.
- Kein Nutzungslimit für KI-Aufrufe je Person
- Keine automatischen Tests, keine CI
