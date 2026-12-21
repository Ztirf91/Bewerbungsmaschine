// Die letzte Trefferliste je Pfad. Sie liegt im Browser (sessionStorage), damit sie da bleibt,
// wenn man zwischendurch in einen anderen Reiter der App wechselt oder die Seite neu lädt.
// Mit dem Schließen des Browser-Tabs ist sie weg, nach einem halben Tag gilt sie als veraltet.

const HALTBAR_MS = 12 * 60 * 60 * 1000
/** Mehr Auswahlen hebt die App nicht auf, damit der Speicher des Browsers nicht vollläuft. */
const AUSWAHLEN_MAX = 5
const schluessel = (userId: string) => `stellensuche-stand:${userId}`

interface Abgelegt<T> {
  zeit: number
  daten: T
}

function lies<T>(userId: string): Record<string, Abgelegt<T>> {
  try {
    const roh: unknown = JSON.parse(sessionStorage.getItem(schluessel(userId)) ?? 'null')
    return typeof roh === 'object' && roh !== null ? (roh as Record<string, Abgelegt<T>>) : {}
  } catch {
    return {}
  }
}

/** Der aufgehobene Stand zu einer Auswahl (Pfad-id oder „ohne Pfad“). null, wenn es keinen frischen gibt. */
export function ladeSuchstand<T>(userId: string, wahl: string): T | null {
  const eintrag = lies<T>(userId)[wahl]
  if (!eintrag || typeof eintrag.zeit !== 'number' || Date.now() - eintrag.zeit > HALTBAR_MS) return null
  return eintrag.daten ?? null
}

export function speichereSuchstand<T>(userId: string, wahl: string, daten: T) {
  const alle = lies<T>(userId)
  alle[wahl] = { zeit: Date.now(), daten }
  // Nur die zuletzt benutzten Auswahlen behalten.
  const behalten = Object.entries(alle)
    .sort(([, a], [, b]) => b.zeit - a.zeit)
    .slice(0, AUSWAHLEN_MAX)
  try {
    sessionStorage.setItem(schluessel(userId), JSON.stringify(Object.fromEntries(behalten)))
  } catch {
    // Speicher voll oder gesperrt: Dann bleibt die Liste nur, solange die Seite offen ist.
    try {
      sessionStorage.setItem(schluessel(userId), JSON.stringify({ [wahl]: alle[wahl] }))
    } catch {
      // Auch das geht nicht. Kein Schaden, die Suche lässt sich wiederholen.
    }
  }
}
