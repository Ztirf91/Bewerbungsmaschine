# Vertrag: `POST /lebenslauf/anpassen`

Die App ruft das auf, wenn die Person auf der Bewerbung „Neu schreiben lassen“ wählt. n8n prüft das Login-Token wie bei den anderen Aufrufen, schreibt nichts in die Datenbank und antwortet mit JSON. Die Vorlage im Textfeld bleibt stehen, bis die Antwort da ist.

Die App behält Stationen, Ausbildung, Kenntnisse und Sprachen aus der Fassung im Menü Lebenslauf. Sie übernimmt aus der Antwort **nur** `kurzprofil` und speichert das an der Bewerbung (`bewerbungen.lebenslauf_json`). Der Text in `profile.cv_text` und die Fassung im Menü bleiben unverändert.

```
POST <VITE_N8N_BASE_URL>/lebenslauf/anpassen
Authorization: Bearer <access_token>
Content-Type: application/json
```

Timeout in der App: 3 Minuten.

## Anfrage

```json
{
  "cv_text": "Rohtext aus dem Lebenslauf",
  "zusatz": "Ergänzungen, kann leer sein",
  "kurzprofil": "Der Absatz, der gerade im Textfeld steht",
  "kommentar": "Optional. Was anders werden soll, kann fehlen",
  "firma": "Name der Firma",
  "stelle": "Bezeichnung der Stelle",
  "job_text": "Text der Ausschreibung, gekürzt"
}
```

## Antwort 200

```json
{
  "status": "ok",
  "kurzprofil": "Ein kurzer Absatz, auf diese Stelle bezogen."
}
```

Leer lassen, wenn der Text dafür nichts hergibt. Keine Stationen, keine Kenntnisse, kein umgeschriebener Lebenslauf.

## Antwort 400

```json
{ "status": "fehler", "code": "zu_wenig_angaben", "meldung": "Dafür braucht es den Lebenslauf-Text." }
```

## Prompt

Du schreibst nur den kurzen Absatz oben auf einem Lebenslauf neu, passend zu einer konkreten Ausschreibung. Quelle sind nur `cv_text` und `zusatz`. Du erfindest keine Arbeitgeber, Daten, Abschlüsse, Orte, Zahlen oder Kenntnisse.

Genau ein Absatz, höchstens drei Sätze und 380 Zeichen. Er sagt, wer die Person fachlich ist und warum sie zu dieser Stelle passt. Kompakt, keine Aufzählung, kein „ich“. Der bisherige `kurzprofil`-Text ist die Vorlage, die du überarbeitest. Steht in `kommentar`, was anders werden soll, hältst du dich daran. Fehlt der Kommentar, schreibst du die Vorlage passend zur Stelle neu.

Antworte nur mit dem JSON oben, Feld `kurzprofil`.
