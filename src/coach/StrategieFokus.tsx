import type { DuEingabe, Idee } from '../types'

function boden(eingabe: DuEingabe): string[] {
  const teile: string[] = []
  if (eingabe.zeit === 'keine') teile.push('Keine Zeit zum Umlernen')
  if (eingabe.zeit === 'monate') teile.push('Ein paar Monate zum Umlernen')
  if (eingabe.zeit === 'jahre') teile.push('Ein bis zwei Jahre zum Umlernen')
  if (eingabe.geld === 'reicht') teile.push('Das Geld reicht')
  if (eingabe.geld === 'knapp') teile.push('Das Geld ist knapp')
  if (eingabe.geld === 'bald') teile.push('Das Geld muss bald reichen')
  if (eingabe.nicht_verhandelbar.trim()) teile.push(eingabe.nicht_verhandelbar.trim())
  return teile
}

/** Der nächste Versuch für das gerade gewählte Ziel, plus der Boden aus „Wer du bist“. */
export function StrategieFokus({ ziel, eingabe }: { ziel: Idee | null; eingabe: DuEingabe }) {
  const grenzen = boden(eingabe)

  return (
    <section id="strategie" className="scroll-mt-24 space-y-3 rounded-lg border border-gray-200 bg-white p-4 sm:p-6">
      <div>
        <h2 className="text-xl font-semibold">Strategie</h2>
        <p className="mt-1 text-sm text-gray-600">
          Der nächste Schritt ist ein Versuch über Monate, nicht die ganze Berufslaufbahn. Mitzählen soll auch, was du
          dabei an Können und Kontakten dazugewinnst.
        </p>
      </div>

      {ziel ? (
        <div className="space-y-2 rounded-md bg-petrol-hell/60 p-3 text-sm">
          <p className="text-xs font-medium text-petrol">
            {ziel.pfad_haupt ? 'Hauptpfad' : ziel.pfad_seit ? 'Pfad' : 'Dieses Ziel'}
          </p>
          <p className="text-base font-semibold">{ziel.titel}</p>
          {ziel.naechster_blick && (
            <p>
              <span className="font-medium">Nächster Blick. </span>
              {ziel.naechster_blick}
            </p>
          )}
          <p className="text-gray-600">Den nächsten Blick änderst du an der Karte unter Ziele.</p>
        </div>
      ) : (
        <p className="text-sm text-gray-600">Noch kein Ziel. Hake unter Ziele an, was du genauer ansehen willst.</p>
      )}

      <div className="text-sm">
        <p className="font-medium">Worunter das nicht rutschen darf</p>
        {grenzen.length > 0 ? (
          <ul className="mt-1 list-disc space-y-1 pl-5 text-gray-700">
            {grenzen.map((grenze) => (
              <li key={grenze}>{grenze}</li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-gray-600">
            Unter „Wer du bist“ steht dazu noch nichts. Zeit, Geld oder etwas Unverhandelbares gehört dort hin.
          </p>
        )}
      </div>
    </section>
  )
}
