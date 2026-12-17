# Vertrag: `POST /lebenslauf/erstellen`

Die App schickt den gespeicherten Lebenslauf-Text. n8n prüft das Login-Token wie bei `POST /bewerbung/erstellen`, ruft die KI auf und antwortet mit JSON. n8n schreibt nichts in die Datenbank. Die App speichert die Fassung erst, wenn die Form stimmt.

```
POST <VITE_N8N_BASE_URL>/lebenslauf/erstellen
Authorization: Bearer <access_token>
Content-Type: application/json
```

Timeout in der App: 3 Minuten.

## Anfrage

```json
{
  "cv_text": "Rohtext aus dem Profil, vom Menschen geprüft",
  "zusatz": "optionale Ergänzungen, kann leer sein"
}
```

## Antwort 200

```json
{
  "status": "ok",
  "lebenslauf": {
    "kurzprofil": "Ein kurzer Absatz: wer die Person fachlich ist und warum sie passt. Höchstens drei Sätze.",
    "stationen": [
      {
        "von": "2019",
        "bis": "heute",
        "rolle": "Rolle",
        "arbeitgeber": "Arbeitgeber",
        "ort": "",
        "punkte": ["Konkrete Tätigkeit mit Ergebnis."]
      }
    ],
    "ausbildung": [
      { "von": "2014", "bis": "2018", "abschluss": "Abschluss", "stelle": "Schule oder Hochschule", "ort": "" }
    ],
    "kenntnisse": ["Werkzeug oder Fachgebiet aus dem Text"],
    "sprachen": ["Deutsch, verhandlungssicher"]
  }
}
```

Es braucht mindestens eine Station oder eine Ausbildung. Datumsfelder dürfen leer sein. Stichpunkte höchstens vier pro Station.

## Antwort 400

```json
{ "status": "fehler", "code": "zu_wenig_angaben", "meldung": "Dafür braucht es den Lebenslauf-Text." }
```

## Prompt

Du setzt einen Lebenslauf auf Deutsch. Du bekommst nur den Rohtext und Ergänzungen. Du erfindest keine Arbeitgeber, Daten, Abschlüsse, Orte, Zahlen oder Kenntnisse. Was im Text nicht steht, bleibt ein leerer String oder fällt weg. Weiche Begriffe wie teamfähig, belastbar oder kommunikativ schreibst du nur, wenn der Text dafür einen konkreten Beleg hat.

Reihenfolge: neueste Station zuerst, wenn sich die Jahre lesen lassen. Sonst die Reihenfolge des Textes. Datumsangaben so lassen, wie sie im Text stehen.

Stichpunkte beginnen mit einem Tätigkeitswort und nennen die Sache: was die Person getan hat, womit, und was dabei herausgekommen ist. Kein „ich“. Höchstens vier Stichpunkte pro Station, jeder ein Satz, höchstens 220 Zeichen.

Kurzprofil: genau ein kurzer Absatz, höchstens drei Sätze und 380 Zeichen. Er steht oben und sagt, wer die Person fachlich ist und warum sie passt. Kompakt, ein Absatz, keine Aufzählung, kein „ich“. Nur aus dem, was der Text hergibt. Sonst leer.

Kein Foto, kein Geburtsdatum, kein Familienstand, kein Gehalt. Antworte nur mit dem JSON oben.
