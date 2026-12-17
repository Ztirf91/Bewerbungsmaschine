import type { ReactNode } from 'react'
import type { DuEingabe, DuStand, Geld, Zeit } from '../types'
import { GELD_WERTE, ZEIT_WERTE } from '../types'
import { formatiereDatumZeit } from '../lib/datum'
import { ERFAHRUNG_MAX } from './du'
import { Eingabefeld } from '../components/Eingabefeld'
import { feld, knopf } from './klassen'

const ZEIT_NAME: Record<Zeit, string> = {
  keine: 'Keine Zeit zum Umlernen',
  monate: 'Ein paar Monate',
  jahre: 'Ein bis zwei Jahre',
}

const GELD_NAME: Record<Geld, string> = {
  reicht: 'Reicht',
  knapp: 'Knapp',
  bald: 'Muss bald reichen',
}

interface DuAbschnittProps {
  eingabe: DuEingabe
  onChange: (eingabe: DuEingabe) => void
  onSpeichern: () => void
  onStandWaehlen: (id: string) => void
  onPdf: (datei: File) => void
  staende: DuStand[]
  aktiverStand: string | null
  geaendert: boolean
  speichert: boolean
  liestPdf: boolean
  gesperrt: boolean
  /** Bild von dir und Nachfrage. Das Formular darunter ist der Weg zum Selbst-Eintragen. */
  denkpartner: ReactNode
  formularOffen: boolean
  erfahrungAusProfil: boolean
}

export function DuAbschnitt({
  eingabe,
  onChange,
  onSpeichern,
  onStandWaehlen,
  onPdf,
  staende,
  aktiverStand,
  geaendert,
  speichert,
  liestPdf,
  gesperrt,
  denkpartner,
  formularOffen,
  erfahrungAusProfil,
}: DuAbschnittProps) {
  const neuster = staende[0]
  const zeigtAelteren = Boolean(aktiverStand && neuster && aktiverStand !== neuster.id)

  function setze<K extends keyof DuEingabe>(feldName: K, wert: DuEingabe[K]) {
    onChange({ ...eingabe, [feldName]: wert })
  }

  return (
    <section id="du" className="scroll-mt-24 space-y-4 rounded-lg border border-gray-200 bg-white p-4 sm:p-6">
      <div>
        <h2 className="text-xl font-semibold">Wollen · Wer du bist</h2>
        <p className="mt-1 text-sm text-gray-600">
          Die Want-Box: was dich interessiert, worin du gut bist, was dich antreibt, dein Rahmen und deine Grenzen. Ein
          sich änderndes Du – nach einer Rückmeldung lohnt ein neuer Blick.
        </p>
      </div>

      {denkpartner}

      <details open={formularOffen} className="rounded-lg border border-gray-200 p-4">
        <summary className="cursor-pointer font-medium">Selbst eintragen: Lebenslauftext und Rahmen</summary>
        <div className="mt-4 space-y-4">
          {erfahrungAusProfil && (
            <p className="rounded-md bg-petrol-hell px-3 py-2 text-sm text-gray-800">
              Der Text unter „Was du schon kannst“ stammt aus deinem Lebenslauf im Profil. Speichern legt ihn hier als
              Stand an.
            </p>
          )}

          {zeigtAelteren && (
            <p className="rounded-md bg-gray-100 px-3 py-2 text-sm text-gray-700">
              Das ist ein älterer Stand. Speichern legt einen neuen an, dieser bleibt erhalten.
            </p>
          )}

          <Eingabefeld
            label="Was du schon kannst"
            hinweis={
              eingabe.erfahrung.length > ERFAHRUNG_MAX - 500
                ? `${eingabe.erfahrung.length} von ${ERFAHRUNG_MAX} Zeichen. Darüber wird der Text gekürzt.`
                : 'Beruf, Ausbildung, was du nebenbei gelernt hast.'
            }
          >
            <textarea
              value={eingabe.erfahrung}
              onChange={(e) => setze('erfahrung', e.target.value)}
              rows={8}
              className={feld}
              disabled={gesperrt}
            />
          </Eingabefeld>

          <div>
            <label className="block text-sm font-medium">
              Lebenslauf als PDF einlesen
              <input
                type="file"
                accept="application/pdf,.pdf"
                disabled={gesperrt || liestPdf}
                className="mt-1 block text-sm"
                onChange={(e) => {
                  const datei = e.target.files?.[0]
                  e.target.value = ''
                  if (datei) onPdf(datei)
                }}
              />
            </label>
            <p className="mt-1 text-xs text-gray-500">
              {liestPdf ? 'PDF wird gelesen …' : 'Die Datei bleibt auf diesem Rechner. Gespeichert wird nur der Text.'}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Eingabefeld label="Ort">
              <input
                value={eingabe.ort}
                onChange={(e) => setze('ort', e.target.value)}
                className={feld}
                disabled={gesperrt}
              />
            </Eingabefeld>
            <Eingabefeld label="Zeit zum Umlernen">
              <select
                value={eingabe.zeit}
                onChange={(e) => setze('zeit', e.target.value as DuEingabe['zeit'])}
                className={feld}
                disabled={gesperrt}
              >
                <option value="">Keine Angabe</option>
                {ZEIT_WERTE.map((wert) => (
                  <option key={wert} value={wert}>
                    {ZEIT_NAME[wert]}
                  </option>
                ))}
              </select>
            </Eingabefeld>
            <Eingabefeld label="Geld">
              <select
                value={eingabe.geld}
                onChange={(e) => setze('geld', e.target.value as DuEingabe['geld'])}
                className={feld}
                disabled={gesperrt}
              >
                <option value="">Keine Angabe</option>
                {GELD_WERTE.map((wert) => (
                  <option key={wert} value={wert}>
                    {GELD_NAME[wert]}
                  </option>
                ))}
              </select>
            </Eingabefeld>
            <Eingabefeld label="Menschen, die mitzählen">
              <input
                value={eingabe.menschen}
                onChange={(e) => setze('menschen', e.target.value)}
                className={feld}
                disabled={gesperrt}
              />
            </Eingabefeld>
          </div>

          <Eingabefeld label="Was gerade nicht verhandelbar ist">
            <textarea
              value={eingabe.nicht_verhandelbar}
              onChange={(e) => setze('nicht_verhandelbar', e.target.value)}
              rows={2}
              className={feld}
              disabled={gesperrt}
            />
          </Eingabefeld>
          <Eingabefeld label="Wie ein guter Alltag aussieht">
            <textarea
              value={eingabe.alltag}
              onChange={(e) => setze('alltag', e.target.value)}
              rows={3}
              className={feld}
              disabled={gesperrt}
            />
          </Eingabefeld>
          <Eingabefeld label="Was nicht mehr dazugehören soll">
            <textarea
              value={eingabe.nicht_mehr}
              onChange={(e) => setze('nicht_mehr', e.target.value)}
              rows={2}
              className={feld}
              disabled={gesperrt}
            />
          </Eingabefeld>
          <Eingabefeld label="Wem zuliebe wäre das?" hinweis="Optional. Manchmal ist der Wunsch eine fremde Stimme.">
            <input
              value={eingabe.wem_zuliebe}
              onChange={(e) => setze('wem_zuliebe', e.target.value)}
              className={feld}
              disabled={gesperrt}
            />
          </Eingabefeld>

          <button type="button" onClick={onSpeichern} disabled={!geaendert || speichert || gesperrt} className={knopf}>
            {speichert ? 'Wird gespeichert …' : 'Stand speichern'}
          </button>

          {staende.length > 1 && (
            <details>
              <summary className="cursor-pointer text-sm font-medium text-gray-700">Ältere Stände</summary>
              <ul className="mt-2 flex flex-wrap gap-2">
                {staende.map((stand) => (
                  <li key={stand.id}>
                    <button
                      type="button"
                      onClick={() => onStandWaehlen(stand.id)}
                      aria-current={stand.id === aktiverStand ? 'true' : undefined}
                      className={`rounded-md border px-2 py-1 text-xs ${
                        stand.id === aktiverStand ? 'border-petrol bg-petrol/10' : 'border-gray-300 bg-white'
                      }`}
                    >
                      {formatiereDatumZeit(stand.erstellt_am)}
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      </details>
    </section>
  )
}
