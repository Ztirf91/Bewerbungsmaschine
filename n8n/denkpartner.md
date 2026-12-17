# Vertrag: KI als Denkpartner im Karrierecoach

Zwei Workflows. Beide prüfen das Login-Token wie `POST /coach/sitzung`, rufen die KI auf und antworten mit JSON. **n8n schreibt nichts in die Datenbank.** Die App speichert erst, wenn die Antwort die Form unten hat. Timeout in der App: 3 Minuten.

```
POST <VITE_KI_BASE_URL>/coach/bild
POST <VITE_KI_BASE_URL>/coach/welt-karte
Authorization: Bearer <access_token>
apikey: <VITE_SUPABASE_ANON_KEY>
Content-Type: application/json
```

Antwort 401 bei fehlendem oder ungültigem Token, wie bei den anderen Workflows. Antwort 400 `{ "status": "fehler", "code": "zu_wenig_angaben", "meldung": "…" }`, wenn die Grundlage fehlt (die App zeigt `meldung`).

Vor dem Einsatz: Migration `supabase/migrations/20261215_coach_denkpartner.sql` ausführen. Implementierung: `supabase/functions/coach/`.

---

## 1. `POST /coach/bild`

Hauptweg ist ein Gespräch (Wait-But-Why-Berufsschau: Wer bin ich? Was trägt mich? Was heißt gelungen?). Das Bild entsteht langsam aus Antworten. Lebenslauf ist optionaler Nebenhinweis. Die Person entscheidet über jede Vermutung.

### Anfrage

`modus`:
- `frage`: Gespräch starten oder fortsetzen. Kein Lebenslauf nötig. Beim ersten Aufruf eine starke Einstiegsfrage.
- `antwort`: Die Antwort auf die letzte Frage einarbeiten. `antwort.antwort` ist leer, wenn die Person die Frage übersprungen hat.
- `entwurf`: Optional Vermutungen aus Lebenslauf/Bewerbungen nachziehen (nur wenn die Person das will).

```json
{
  "modus": "entwurf",
  "lebenslauf": "Text, höchstens 12.000 Zeichen",
  "zusatz": "Ergänzungen aus dem Profil, kann leer sein",
  "rahmen": {
    "ort": "", "zeit": "monate", "geld": "", "menschen": "",
    "nicht_verhandelbar": "", "alltag": "", "nicht_mehr": "", "wem_zuliebe": ""
  },
  "rueckmeldungen": [
    { "firma": "", "stelle": "", "status": "Absage", "notizen": "höchstens 500 Zeichen" }
  ],
  "punkte": [
    { "id": "uuid", "bereich": "koennen", "text": "", "art": "vermutung", "urteil": "stimmt_nicht" }
  ],
  "gespraech": [{ "frage": "", "antwort": "" }],
  "antwort": { "frage": "", "antwort": "" }
}
```

- `rahmen.zeit`: `keine`, `monate`, `jahre` oder `""`. `rahmen.geld`: `reicht`, `knapp`, `bald` oder `""`.
- `rueckmeldungen`: höchstens 15, nur Bewerbungen mit Status nach dem Entwurf, Notiz oder Termin.
- `punkte`: das bisherige Bild mit dem Urteil der Person: `offen`, `stimmt`, `stimmt_nicht`, `korrigiert` (dann ist `text` die Fassung der Person).
- `gespraech`: höchstens die letzten 12 Fragen und Antworten.
- `antwort` gibt es nur bei `modus: "antwort"`.

### Antwort 200

```json
{
  "neue_punkte": [
    { "bereich": "koennen", "text": "Du kannst Abläufe mit vielen Beteiligten ordnen.", "beleg": "Lagerumzug mit 40 Personen (Lebenslauf)", "art": "belegt" },
    { "bereich": "antrieb", "text": "Vermutlich zieht dich sichtbarer, greifbarer Fortschritt mehr als Ansehen.", "beleg": "Du hast zweimal von der Planung in die Umsetzung gewechselt.", "art": "vermutung" }
  ],
  "naechste_frage": {
    "frage": "Erzähl von einem Arbeitstag, nach dem du richtig zufrieden nach Hause gegangen bist. Was war da los?",
    "warum": "Daran zeigt sich, was dich trägt.",
    "bereich": "antrieb"
  }
}
```

- `bereich`: genau `interesse`, `koennen`, `antrieb`, `rahmen` oder `grenzen`.
- `art`: `belegt` nur, wenn es so im Lebenslauf, in den Ergänzungen oder in einer Antwort steht. Sonst `vermutung`.
- `text` höchstens 300 Zeichen, `beleg` höchstens 300 Zeichen.
- `frage`: in der Regel keine neuen Punkte; `naechste_frage` soll gesetzt sein.
- `antwort`: 0 bis 3 neue Punkte aus der Antwort, plus nächste Frage.
- `entwurf`: 3 bis 8 vorsichtige Vermutungen aus Unterlagen; leer ist nicht erlaubt.
- `naechste_frage` darf `null` sein, wenn das Bild für jetzt reicht.

### Prompt

Der verbindliche Prompt steht in `supabase/functions/coach/index.ts` (`BILD_PROMPT`): Gespräch zuerst, Wait-But-Why-Fragen nach Erlebnissen, Bild langsam schärfen, Lebenslauf nur Nebenhinweis.

---

## 2. `POST /coach/welt-karte`

Pro Ziel auf der Merkliste eine Einschätzung, wie diese Arbeit in der Welt aussieht, und was die Person selbst herausfinden sollte.

### Anfrage

```json
{
  "idee": {
    "titel": "", "a_satz": "", "stern_satz": "", "strecke": "laenger", "welt_satz": "", "naechster_blick": ""
  },
  "rahmen": { "ort": "Hamburg", "zeit": "monate", "geld": "knapp" },
  "staerken": ["bestätigte oder belegte Punkte aus koennen, höchstens 12"],
  "gelernt": "Was die Person selbst herausgefunden hat, kann leer sein",
  "rueckmeldungen": [{ "firma": "", "stelle": "", "status": "", "notizen": "" }],
  "karte_bisher": null
}
```

`karte_bisher` ist die vorherige Karte (gleiche Form wie die Antwort) oder `null`. Ist sie gesetzt, soll die KI sie mit `gelernt` und den Rückmeldungen überarbeiten, nicht von vorn anfangen.

### Antwort 200

```json
{
  "alltag": "Was die Arbeit im Alltag wirklich verlangt, höchstens 1.200 Zeichen.",
  "einstieg": ["Wege hinein, 2 bis 5 Einträge, je höchstens 300 Zeichen"],
  "wandel": "Was sich gerade ändert, z. B. durch KI oder Regulierung. Höchstens 900 Zeichen, darf leer sein.",
  "unklar": [
    { "frage": "Die größte Unsicherheit für diese Person", "test": "Ein günstiger Weg, es herauszufinden, konkret" }
  ],
  "pruefen": ["Wo man das prüft, 1 bis 4 Einträge, z. B. BERUFENET der Arbeitsagentur"],
  "aus_rueckmeldungen": "Was die Bewerbungen der Person für dieses Ziel zeigen. Leer, wenn nichts dazu passt."
}
```

`alltag`, mindestens ein `einstieg` und mindestens ein `unklar` sind Pflicht. `unklar` hat 1 bis 3 Einträge.

### Prompt

```
Du kennst die Arbeitswelt in Deutschland sehr gut: Berufe, Wege hinein, was Arbeitgeber erwarten, was sich gerade ändert.
Du beschreibst für eine Person, wie eine bestimmte Arbeit in der Welt aussieht. Du-Form, kurze Sätze, Alltagssprache. Keine Werbung für den Beruf, keine Abschreckung.

alltag: Was man den Tag über wirklich tut, mit wem, unter welchem Druck. Was Außenstehende oft falsch einschätzen.
einstieg: Realistische Wege hinein für genau diese Person, mit ihren Stärken und ihrem Rahmen (Zeit zum Umlernen, Geld, Ort). Ausbildung, Weiterbildung, Quereinstieg, typische erste Stelle. Nenne Abschlüsse oder Zertifikate nur, wenn es sie wirklich gibt.
wandel: Was sich an dieser Arbeit gerade verschiebt. Vorsichtig formulieren, keine Prognosen als Tatsachen.
unklar: Die ein bis drei größten Unsicherheiten, ob das für diese Person passt. Zu jeder ein günstiger Test, der höchstens ein paar Stunden oder Tage kostet: mit zwei Leuten aus dem Feld sprechen (nenne 3 Fragen), 15 Anzeigen lesen und zählen, was verlangt wird, einen Probetag oder ein kleines Projekt.
pruefen: Wo man deine Einschätzung prüfen kann. Nur Quellen, die es gibt (z. B. BERUFENET, Entgeltatlas, Tarifverträge, Kammern, Berufsverbände). Keine erfundenen Links.
aus_rueckmeldungen: Wenn Bewerbungen zu diesem Ziel passen, was sie zeigen (z. B. Absagen wegen fehlender Erfahrung mit X). Sonst leer.

Keine Gehaltszahlen, keine Statistiken, keine Zahlen zum Arbeitsmarkt. Du kennst den Arbeitsmarkt von heute nicht. Sag das nicht in jedem Satz, aber behaupte nichts, was aktuelle Daten bräuchte.
Wenn gelernt gesetzt ist, hat die Person etwas selbst herausgefunden. Das wiegt schwerer als deine Einschätzung. Arbeite es ein und streiche Unsicherheiten, die sich erledigt haben.
Wenn karte_bisher gesetzt ist, überarbeite sie, statt neu anzufangen.

Antworte nur mit JSON in der Form, die der Workflow verlangt.
```
