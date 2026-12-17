import { useState } from 'react'
import type { BildFrage } from '../types'
import { BEREICH_TEXT, FRAGEN_MAX } from './bild'
import { feld, knopf, knopfLeise } from './klassen'

interface Props {
  frage: BildFrage | null
  gespraech: { frage: string; antwort: string }[]
  onAntwort: (antwort: string) => void
  onStarten: () => void
  onWeiterfragen: () => void
  arbeitet: boolean
  gesperrt: boolean
}

/** Die KI tritt mit dir in ein Gespräch und schärft so langsam das Bild. Immer nur eine Frage. */
export function Nachfrage({
  frage,
  gespraech,
  onAntwort,
  onStarten,
  onWeiterfragen,
  arbeitet,
  gesperrt,
}: Props) {
  const [antwort, setAntwort] = useState('')
  const genugGefragt = gespraech.length >= FRAGEN_MAX
  const nochKeinGespraech = gespraech.length === 0 && !frage

  function absenden(text: string) {
    onAntwort(text)
    setAntwort('')
  }

  return (
    <section aria-labelledby="nachfrage-titel" className="space-y-3 rounded-lg border border-petrol-rand bg-petrol-hell/50 p-4">
      <h3 id="nachfrage-titel" className="font-titel text-base font-semibold text-petrol-dunkel">
        Gespräch: Wer bist du?
      </h3>
      <p className="text-sm text-gray-700">
        Want-Box im Gespräch: Was interessiert dich? Worin bist du gut? Was gibt dir Energie – und was nicht mehr? Die KI
        fragt nach Erlebnissen und baut daraus nach und nach ein Bild. Die Ziele kommen später aus der Schnittmenge mit
        dem, was die Welt braucht.
      </p>

      {frage ? (
        <>
          <div aria-live="polite">
            <p className="text-base font-medium">{frage.frage}</p>
            <p className="mt-1 text-xs text-gray-600">
              {BEREICH_TEXT[frage.bereich].name}
              {frage.warum ? ` · ${frage.warum}` : ''}
            </p>
          </div>
          <label htmlFor="nachfrage-antwort" className="sr-only">
            Deine Antwort
          </label>
          <textarea
            id="nachfrage-antwort"
            value={antwort}
            onChange={(e) => setAntwort(e.target.value)}
            rows={4}
            maxLength={2000}
            placeholder="Erzähl von etwas Konkretem. Ein Tag, eine Entscheidung, eine Hilfe, die du jemandem gegeben hast."
            className={feld}
            disabled={gesperrt}
          />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => absenden(antwort.trim())} disabled={gesperrt || !antwort.trim()} className={knopf}>
              {arbeitet ? 'Die KI denkt nach …' : 'Antworten'}
            </button>
            <button type="button" onClick={() => absenden('')} disabled={gesperrt} className={knopfLeise}>
              Andere Frage
            </button>
          </div>
        </>
      ) : (
        <div className="space-y-2 text-sm">
          {nochKeinGespraech ? (
            <>
              <p className="text-gray-700">
                Noch kein Gespräch. Die erste Frage ist bewusst offen – danach wird es aus deinen Antworten immer
                genauer.
              </p>
              <button type="button" onClick={onStarten} disabled={gesperrt} className={knopf}>
                {arbeitet ? 'Die KI denkt nach …' : 'Gespräch starten'}
              </button>
            </>
          ) : (
            <>
              <p className="text-gray-700">
                {genugGefragt
                  ? 'Für jetzt ist genug gefragt. Schau oben auf das Bild und entscheide die Vermutungen. Später kannst du eine neue Runde starten.'
                  : 'Gerade keine offene Frage. Du kannst weiterfragen lassen – das Bild wird damit schärfer.'}
              </p>
              {!genugGefragt && (
                <button type="button" onClick={onWeiterfragen} disabled={gesperrt} className={knopf}>
                  {arbeitet ? 'Die KI denkt nach …' : 'Nächste Frage'}
                </button>
              )}
            </>
          )}
        </div>
      )}

      {gespraech.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer text-gray-600">Bisher im Gespräch ({gespraech.length})</summary>
          <ol className="mt-2 space-y-2">
            {gespraech.map((eintrag, index) => (
              <li key={index}>
                <p className="font-medium">{eintrag.frage}</p>
                <p className="whitespace-pre-wrap text-gray-700">{eintrag.antwort || '(übersprungen)'}</p>
              </li>
            ))}
          </ol>
        </details>
      )}
    </section>
  )
}
