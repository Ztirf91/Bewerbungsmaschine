import type { ReactNode } from 'react'
import { Eingabefeld } from '../components/Eingabefeld'
import { feld, knopf, knopfLeise } from './klassen'

interface WeltAbschnittProps {
  /** Eine Weltkarte pro Ziel auf der Merkliste. */
  karten: ReactNode
  notizen: string
  text: string
  offen: string
  onNotizen: (wert: string) => void
  onText: (wert: string) => void
  onOffen: (wert: string) => void
  onNotizenSpeichern: () => void
  onEinschaetzungSpeichern: () => void
  notizenGeaendert: boolean
  einschaetzungGeaendert: boolean
  speichertNotizen: boolean
  speichertEinschaetzung: boolean
  gesperrt: boolean
}

export function WeltAbschnitt({
  karten,
  notizen,
  text,
  offen,
  onNotizen,
  onText,
  onOffen,
  onNotizenSpeichern,
  onEinschaetzungSpeichern,
  notizenGeaendert,
  einschaetzungGeaendert,
  speichertNotizen,
  speichertEinschaetzung,
  gesperrt,
}: WeltAbschnittProps) {
  return (
    <section id="welt" className="scroll-mt-24 space-y-4 rounded-lg border border-gray-200 bg-white p-4 sm:p-6">
      <div>
        <h2 className="text-xl font-semibold">Realität · Was die Welt braucht</h2>
        <p className="mt-1 text-sm text-gray-600">
          Die Realität-Seite aus Wait But Why: wo Bedarf ist, was eine Arbeit verlangt, wie man hineinkommt, was sich
          ändert. Eine sich ändernde Welt – was du lernst, fließt wieder hinein.
        </p>
      </div>

      {karten}

      <details className="rounded-lg border border-gray-200 p-4">
        <summary className="cursor-pointer font-medium">Allgemeine Notizen zur Arbeitswelt</summary>
        <div className="mt-4 space-y-4">
          <Eingabefeld
            label="Was du schon weißt oder vermutest: wo Bedarf ist, was fehlt, was sich ändert"
            hinweis="Fließt in die Vorschläge für Ziele ein."
          >
            <textarea
              value={notizen}
              onChange={(e) => onNotizen(e.target.value)}
              rows={4}
              className={feld}
              disabled={gesperrt}
            />
          </Eingabefeld>
          <button
            type="button"
            onClick={onNotizenSpeichern}
            disabled={!notizenGeaendert || speichertNotizen || gesperrt}
            className={knopfLeise}
          >
            {speichertNotizen ? 'Wird gespeichert …' : 'Notizen speichern'}
          </button>

          {(text || offen) && (
            <>
              <Eingabefeld label="Was sich beim letzten Vorschlag gezeigt hat" hinweis="Einschätzung. Du kannst sie ändern.">
                <textarea
                  value={text}
                  onChange={(e) => onText(e.target.value)}
                  rows={5}
                  className={feld}
                  disabled={gesperrt}
                />
              </Eingabefeld>
              <Eingabefeld label="Was offen bleibt">
                <textarea
                  value={offen}
                  onChange={(e) => onOffen(e.target.value)}
                  rows={3}
                  className={feld}
                  disabled={gesperrt}
                />
              </Eingabefeld>
              <button
                type="button"
                onClick={onEinschaetzungSpeichern}
                disabled={!einschaetzungGeaendert || speichertEinschaetzung || gesperrt}
                className={knopf}
              >
                {speichertEinschaetzung ? 'Wird gespeichert …' : 'Einschätzung speichern'}
              </button>
            </>
          )}
        </div>
      </details>
    </section>
  )
}
