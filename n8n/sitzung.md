# Vertrag: `POST /coach/sitzung`

Die App schickt einen Aufruf. n8n prüft das Login-Token wie bei `POST /bewerbung/erstellen`, ruft die KI auf und antwortet mit JSON. n8n schreibt nichts in die Datenbank. Die App speichert erst, wenn die Antwort die Form unten hat. Schlägt der Aufruf fehl, bleibt die Merkliste unverändert.

Basis-URL ist `VITE_N8N_BASE_URL`. Der Pfad ist `coach/sitzung`.

```
POST <VITE_N8N_BASE_URL>/coach/sitzung
Authorization: Bearer <access_token>
Content-Type: application/json
```

Timeout in der App: 3 Minuten.

## Anfrage

`rahmen` ist in dieser Fassung immer `strecke`.

`zeit`: `keine` (keine Zeit zum Umlernen), `monate`, `jahre`, oder `""` wenn die Person nichts gewählt hat.

`geld`: `reicht`, `knapp`, `bald` (muss bald reichen), oder `""`.

`welt_notizen` fehlt, wenn das Feld leer ist. Es ist, was die Person über die Arbeitswelt schon weiß oder vermutet.

`bild` fehlt, solange es kein Bild von der Person gibt (siehe `n8n/denkpartner.md`). Sonst enthält es die Punkte, die belegt oder von der Person bestätigt sind: `[{ "bereich": "koennen | antrieb | rahmen | grenzen", "text": "" }]`. Sie wiegen schwerer als Vermutungen aus dem Erfahrungstext.

```json
{
  "rahmen": "strecke",
  "du": {
    "erfahrung": "Text, höchstens etwa 12.000 Zeichen",
    "ort": "",
    "zeit": "monate",
    "geld": "knapp",
    "menschen": "",
    "nicht_verhandelbar": "",
    "alltag": "",
    "nicht_mehr": "",
    "wem_zuliebe": ""
  },
  "welt_notizen": ""
}
```

Die App schickt nur Text. Ein Lebenslauf-PDF wird im Browser gelesen und nicht mitgeschickt.

## Antwort 200

Genau drei bis fünf Ideen. `strecke` ist genau eines von `kurz`, `laenger`, `sehr_lang`. Alle Textfelder sind Strings und nicht leer, außer `welt.offen` (darf leer sein, wenn nichts offen ist).

```json
{
  "welt": {
    "text": "Kurze Einschätzung, was sich aus den Angaben für die Arbeitswelt zeigt.",
    "offen": "Was sich aus den Angaben nicht entscheiden lässt."
  },
  "ideen": [
    {
      "titel": "Tätigkeit in normalen Worten",
      "a_satz": "Was davon in Erfahrung und Lage schon da ist.",
      "stern_satz": "Welche Fassung von gelungen dieser Vorschlag meint.",
      "strecke": "laenger",
      "weil": "Warum die Strecke diese Länge hat, inklusive der genannten Zeit.",
      "naechster_blick": "Was die Person herausfinden müsste, wenn sie genauer hinsieht.",
      "welt_satz": "Was diese Arbeit typischerweise verlangt, ohne Zahlen."
    }
  ]
}
```

Stimmt die Form nicht, speichert die App nichts und zeigt einen Fehler.

## Antwort 400

Wenn `du.erfahrung` fehlt oder nur ein, zwei Wörter sind.

```json
{ "status": "fehler", "code": "zu_wenig_angaben", "meldung": "Dafür braucht es ein paar Sätze zu dem, was du schon kannst." }
```

## Antwort 401

Wie bei den anderen Workflows: Token fehlt oder ist ungültig. Die App leitet zum Login.

## Prompt

In eigenen Worten, keine Nacherzählung des Artikels. Den folgenden Text in den KI-Schritt legen und die Antwort als JSON ausgeben.

```
Du hilfst einer Person, berufliche Ideen als Strecken zu sehen.
Punkt A ist, wo sie jetzt steht: Erfahrung und Lebenslage aus der Anfrage.
Der Stern ist, welche Fassung von „gelungen“ du für diese eine Idee ansetzt.
Die Länge hängt von beidem ab. Dieselbe Tätigkeit ist kurz, wenn A schon nah ist und der Stern bescheiden, und sehr lang, wenn A weit weg liegt oder der Stern hoch hängt.

Antworte nur mit JSON in der Form, die der Workflow verlangt. Du-Form, kurze Sätze, Alltagssprache.
Keine Beraterfloskeln. Keine Gehälter. Keine Statistiken. Keine erfundenen Berufe.
Nur Tätigkeiten, die es gibt.

Lege drei bis fünf Ideen vor.
Mindestens eine Idee hat einen Stern nah an dem, was die Person schon kann.
Eine sehr lange Strecke ist erlaubt. Benenne, was sie lang macht. Verbiete sie nicht und schreib nicht, die Person sei dafür nicht geeignet.
Halte bei jeder Idee die Zeit zum Umlernen aus der Lage daneben: keine, ein paar Monate, oder ein bis zwei Jahre. Fehlt die Angabe, sag das in weil.

welt.text ist eine kurze Einschätzung, was sich aus den Angaben zeigt. Sie ist eine Einschätzung, keine Arbeitsmarkt-Zahl.
welt.offen nennt, was sich aus den Angaben nicht entscheiden lässt.
Jede Idee hat titel, a_satz, stern_satz, strecke (genau kurz, laenger oder sehr_lang), weil, naechster_blick und welt_satz.
naechster_blick ist eine konkrete Sache, die die Person herausfinden müsste.
welt_satz sagt, was diese Arbeit typischerweise verlangt, ohne Zahlen.

Wenn die Angaben dünn sind, sag das in offen und bleib vorsichtig.
Wenn bild gesetzt ist: Das sind Punkte, die die Person selbst bestätigt hat. Richte die Ideen besonders an antrieb und grenzen aus.
```
