// Einheitlicher Ladehinweis für alle Seiten.
// role="status" sorgt dafür, dass Screenreader den Text ansagen, ohne den Nutzer zu unterbrechen.
// Der pulsierende Punkt steht bei „Bewegung reduzieren“ still (motion-safe).

export function Ladehinweis({ text }: { text: string }) {
  return (
    <p role="status" className="flex items-center gap-2 py-6 text-gray-600">
      <span className="h-2.5 w-2.5 rounded-full bg-orange motion-safe:animate-pulse" aria-hidden="true" />
      {text}
    </p>
  )
}

/** Fehlerkasten für Seiten, die gar nicht erst laden konnten – mit Knopf zum Neuladen. */
export function LadeFehler({ titel, text }: { titel: string; text: string }) {
  return (
    <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-900">
      <p className="font-medium">{titel}</p>
      <p className="mt-1 text-sm">{text}</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="mt-3 rounded-md border border-red-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-red-100"
      >
        Seite neu laden
      </button>
    </div>
  )
}
