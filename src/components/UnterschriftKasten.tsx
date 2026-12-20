import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { ladeUnterschrift, loescheUnterschrift, speichereUnterschrift } from '../lib/supabase'
import { bereiteUnterschriftVor, UnterschriftFehler } from '../lib/unterschrift'

type Meldung = { art: 'erfolg' | 'fehler'; text: string } | null

/**
 * Unterschrift für Word und PDF hinterlegen.
 * Wird sofort gespeichert – unabhängig vom Knopf „Profil speichern“.
 */
export function UnterschriftKasten({ userId }: { userId: string }) {
  const [vorschau, setVorschau] = useState<string | null>(null)
  const [laedt, setLaedt] = useState(true)
  const [arbeitet, setArbeitet] = useState(false)
  const [meldung, setMeldung] = useState<Meldung>(null)

  // Vorschau-Adresse (Object-URL) wechseln und die alte freigeben, damit kein Speicher liegen bleibt.
  // Die aktuelle Adresse steht zusätzlich in einer Ref, damit das Aufräumen beim Verlassen sie kennt.
  const aktuelleUrl = useRef<string | null>(null)
  function zeige(bild: Blob | null) {
    if (aktuelleUrl.current) URL.revokeObjectURL(aktuelleUrl.current)
    aktuelleUrl.current = bild ? URL.createObjectURL(bild) : null
    setVorschau(aktuelleUrl.current)
  }

  useEffect(() => {
    let abgebrochen = false
    ladeUnterschrift(userId).then(({ bild }) => {
      if (abgebrochen) return
      zeige(bild)
      setLaedt(false)
    })
    return () => {
      abgebrochen = true
    }
  }, [userId])

  // Beim Verlassen der Seite die letzte Vorschau freigeben.
  useEffect(
    () => () => {
      if (aktuelleUrl.current) URL.revokeObjectURL(aktuelleUrl.current)
    },
    [],
  )

  async function dateiGewaehlt(event: ChangeEvent<HTMLInputElement>) {
    const datei = event.target.files?.[0]
    event.target.value = ''
    if (!datei) return
    setArbeitet(true)
    setMeldung(null)
    try {
      const bild = await bereiteUnterschriftVor(datei)
      const { error } = await speichereUnterschrift(userId, bild)
      if (error) {
        setMeldung({
          art: 'fehler',
          text: /bucket/i.test(error.message)
            ? 'Der Speicherplatz für Unterschriften ist noch nicht eingerichtet. Vermutlich fehlt die Datenbank-Änderung 20261109_unterschrift.sql.'
            : 'Die Unterschrift konnte nicht gespeichert werden. Vermutlich war die Internetverbindung kurz weg oder die Anmeldung ist abgelaufen. Bitte noch einmal versuchen.',
        })
        return
      }
      zeige(bild)
      setMeldung({ art: 'erfolg', text: 'Unterschrift gespeichert. Prüfe in der Vorschau, ob sie sauber aussieht.' })
    } catch (fehler) {
      setMeldung({
        art: 'fehler',
        text: fehler instanceof UnterschriftFehler ? fehler.message : 'Das Bild konnte nicht gelesen werden. Ist es ein PNG oder JPG?',
      })
    } finally {
      setArbeitet(false)
    }
  }

  async function entfernen() {
    if (!window.confirm('Unterschrift wirklich entfernen? Neue Downloads haben dann wieder Platz zum Unterschreiben von Hand.')) return
    setArbeitet(true)
    setMeldung(null)
    const { error } = await loescheUnterschrift(userId)
    setArbeitet(false)
    if (error) {
      setMeldung({ art: 'fehler', text: 'Entfernen hat nicht geklappt. Bitte die Seite neu laden und noch einmal versuchen.' })
      return
    }
    zeige(null)
    setMeldung({ art: 'erfolg', text: 'Unterschrift entfernt.' })
  }

  return (
    <section id="unterschrift" className="space-y-4 rounded-2xl border border-petrol/10 bg-white p-4 sm:p-5" aria-labelledby="unterschrift-titel">
      <div>
        <h2 id="unterschrift-titel" className="font-titel text-2xl text-tinte">
          Unterschrift
        </h2>
        <p className="mt-1 text-sm text-gray-600">
          Erscheint in Word und PDF über deinem Namen. Unterschreib mit dunklem Stift auf weißem Papier und fotografiere es gerade von
          oben. Die App macht den Hintergrund durchsichtig und schneidet den Rand ab. Gespeichert wird nur das bearbeitete Bild, und
          nur du kannst es sehen.
        </p>
      </div>

      {laedt ? (
        <p className="text-sm text-gray-500">Wird geladen …</p>
      ) : vorschau ? (
        <div className="inline-block rounded-md border border-gray-200 bg-white px-6 py-3">
          <img src={vorschau} alt="Deine hinterlegte Unterschrift" className="h-16 w-auto" />
        </div>
      ) : (
        <p className="text-sm text-gray-500">Noch keine Unterschrift hinterlegt.</p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <label
          className={`inline-block cursor-pointer rounded-md border border-petrol px-4 py-2 text-sm font-medium text-petrol hover:bg-petrol-hell ${
            arbeitet ? 'pointer-events-none opacity-50' : ''
          }`}
        >
          {arbeitet ? 'Wird bearbeitet …' : vorschau ? 'Andere Unterschrift wählen' : 'Bild der Unterschrift wählen'}
          <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={arbeitet} onChange={dateiGewaehlt} />
        </label>
        {vorschau && (
          <button type="button" onClick={entfernen} disabled={arbeitet} className="text-sm text-red-700 underline hover:text-red-900">
            Entfernen
          </button>
        )}
      </div>

      {meldung && (
        <p
          role={meldung.art === 'fehler' ? 'alert' : 'status'}
          className={`rounded-md p-3 text-sm ${meldung.art === 'fehler' ? 'bg-red-50 text-red-800' : 'bg-green-50 text-green-800'}`}
        >
          {meldung.text}
        </p>
      )}
    </section>
  )
}
