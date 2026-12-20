import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { bereiteProfilfotoVor, ProfilfotoFehler } from '../lib/profilfoto'
import { ladeProfilfoto, loescheProfilfoto, speichereProfilfoto } from '../lib/supabase'

type Meldung = { art: 'erfolg' | 'fehler'; text: string } | null

/**
 * Profilfoto für den Lebenslauf. Wird sofort gespeichert, unabhängig vom Knopf „Text speichern“.
 * `onFoto` gibt die Vorschau-Adresse weiter, damit das Blatt daneben dasselbe Bild zeigt.
 */
export function ProfilfotoKasten({
  userId,
  onFoto,
}: {
  userId: string
  onFoto: (url: string | null, bild: Blob | null) => void
}) {
  const [vorschau, setVorschau] = useState<string | null>(null)
  const [laedt, setLaedt] = useState(true)
  const [arbeitet, setArbeitet] = useState(false)
  const [meldung, setMeldung] = useState<Meldung>(null)
  const aktuelleUrl = useRef<string | null>(null)

  function zeige(bild: Blob | null) {
    if (aktuelleUrl.current) URL.revokeObjectURL(aktuelleUrl.current)
    aktuelleUrl.current = bild ? URL.createObjectURL(bild) : null
    setVorschau(aktuelleUrl.current)
    onFoto(aktuelleUrl.current, bild)
  }

  useEffect(() => {
    let abgebrochen = false
    ladeProfilfoto(userId).then(({ bild, error }) => {
      if (abgebrochen) return
      if (error) {
        setMeldung({
          art: 'fehler',
          text: 'Der Speicherplatz für Profilfotos fehlt noch. Bitte die Datei supabase/migrations/20261220_profilfoto.sql im Supabase-SQL-Editor ausführen.',
        })
      }
      zeige(bild)
      setLaedt(false)
    })
    return () => {
      abgebrochen = true
    }
    // onFoto kommt vom Elternteil und soll den Ladevorgang nicht neu starten.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId])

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
      const bild = await bereiteProfilfotoVor(datei)
      const { error } = await speichereProfilfoto(userId, bild)
      if (error) {
        setMeldung({
          art: 'fehler',
          text: /bucket/i.test(error.message)
            ? 'Der Speicherplatz für Profilfotos ist noch nicht eingerichtet. Bitte die Datei supabase/migrations/20261220_profilfoto.sql im Supabase-SQL-Editor ausführen.'
            : 'Das Foto konnte nicht gespeichert werden. Vermutlich war die Internetverbindung kurz weg oder die Anmeldung ist abgelaufen. Bitte noch einmal versuchen.',
        })
        return
      }
      zeige(bild)
      setMeldung({ art: 'erfolg', text: 'Foto gespeichert. Es erscheint oben auf dem Lebenslauf.' })
    } catch (fehler) {
      setMeldung({
        art: 'fehler',
        text: fehler instanceof ProfilfotoFehler ? fehler.message : 'Das Bild konnte nicht gelesen werden. Ist es ein PNG oder JPG?',
      })
    } finally {
      setArbeitet(false)
    }
  }

  async function entfernen() {
    if (!window.confirm('Profilfoto wirklich entfernen? Der Lebenslauf erscheint dann wieder ohne Foto.')) return
    setArbeitet(true)
    setMeldung(null)
    const { error } = await loescheProfilfoto(userId)
    setArbeitet(false)
    if (error) {
      setMeldung({ art: 'fehler', text: 'Entfernen hat nicht geklappt. Bitte die Seite neu laden und noch einmal versuchen.' })
      return
    }
    zeige(null)
    setMeldung({ art: 'erfolg', text: 'Foto entfernt.' })
  }

  return (
    <section id="profilfoto" className="space-y-4 rounded-2xl border border-petrol/10 bg-white p-4 sm:p-5" aria-labelledby="profilfoto-titel">
      <div className="flex flex-wrap items-start gap-4">
        <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-petrol-hell">
          {laedt ? (
            <span className="px-2 text-center text-xs text-gray-500">Lädt …</span>
          ) : vorschau ? (
            <img src={vorschau} alt="Dein hinterlegtes Profilfoto" className="h-full w-full object-cover" />
          ) : (
            <span className="px-2 text-center text-xs text-petrol-dunkel">Foto</span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h2 id="profilfoto-titel" className="font-titel text-2xl text-tinte">
            Profilfoto
          </h2>
          <p className="mt-1 text-sm text-gray-600">
            Zuerst hochladen, danach steht es oben auf dem Lebenslauf, in Word und PDF. Die App schneidet es quadratisch zu.
            Gespeichert wird nur das bearbeitete Bild, und nur du kannst es sehen.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label
          className={`inline-block cursor-pointer rounded-md border border-petrol px-4 py-2 text-sm font-medium text-petrol hover:bg-petrol-hell ${
            arbeitet ? 'pointer-events-none opacity-50' : ''
          }`}
        >
          {arbeitet ? 'Wird bearbeitet …' : vorschau ? 'Anderes Foto wählen' : 'Profilfoto hochladen'}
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
