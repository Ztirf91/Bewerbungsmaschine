import { useEffect, useState } from 'react'
import { useAuth } from '../../auth/AuthContext'
import { dateiname } from '../../lib/brief'
import { Eingabefeld, eingabeKlassen } from '../Eingabefeld'
import { LebenslaufBlatt } from '../LebenslaufBlatt'
import { alsLebenslauf, lebenslaufKontakt, passeLebenslaufFuerBewerbung, speichereProfiltext } from '../../lib/lebenslauf'
import { useProfilfoto } from '../../lib/useProfilfoto'
import { ladeProfil, supabase } from '../../lib/supabase'
import { useMaschinenArbeit } from '../../maschine/maschine'
import type { Bewerbung, LebenslaufDokument } from '../../types'

/** Der Absatz aus dem Menü Lebenslauf ist die Vorlage. Stationen bleiben, der Text gilt nur für diese Bewerbung. */
export function LebenslaufZurStelle({
  bewerbung,
  onFassung,
  onOffen,
  onHinweis,
}: {
  bewerbung: Bewerbung
  onOffen: (offen: boolean) => void
  onFassung: (dokument: LebenslaufDokument) => void
  onHinweis: (text: string) => void
}) {
  const { session } = useAuth()
  const userId = session?.user.id
  const foto = useProfilfoto(userId)
  const gespeichert = alsLebenslauf(bewerbung.lebenslauf_json)?.kurzprofil
  const [name, setName] = useState('')
  const [kontakt, setKontakt] = useState('')
  const [basis, setBasis] = useState<LebenslaufDokument | null>(alsLebenslauf(bewerbung.lebenslauf_json))
  const [text, setText] = useState(gespeichert ?? '')
  const [geladen, setGeladen] = useState(false)
  const [kommentar, setKommentar] = useState('')
  const [arbeitet, setArbeitet] = useState(false)
  const [speichert, setSpeichert] = useState(false)
  const [gesichert, setGesichert] = useState<string | null>(null)
  const [wordLaeuft, setWordLaeuft] = useState(false)

  useMaschinenArbeit('lebenslauf-anpassen', arbeitet, 'Profiltext wird neu geschrieben …')

  useEffect(() => {
    if (!userId) return
    let aktiv = true
    // Gehört die Bewerbung zu einem Pfad mit eigenem Profiltext, ist der die Vorlage statt des allgemeinen Absatzes.
    const pfadAbfrage = bewerbung.pfad_id
      ? supabase.from('coach_ideen').select('profiltext').eq('id', bewerbung.pfad_id).maybeSingle()
      : Promise.resolve({ data: null })
    Promise.all([ladeProfil(userId), pfadAbfrage]).then(([{ profil }, { data: pfad }]) => {
      if (!aktiv) return
      const fassung = alsLebenslauf(profil?.lebenslauf_json)
      const vomPfad = typeof pfad?.profiltext === 'string' ? pfad.profiltext.trim() : ''
      setName(profil?.vollname?.trim() ?? '')
      setKontakt(lebenslaufKontakt(profil))
      setBasis(fassung && vomPfad ? { ...fassung, kurzprofil: vomPfad } : fassung)
      setGeladen(true)
      if (gespeichert === undefined && fassung) setText((aktuell) => aktuell || vomPfad || fassung.kurzprofil)
    })
    return () => {
      aktiv = false
    }
  }, [userId, gespeichert, bewerbung.pfad_id])

  const vorlage = (gespeichert !== undefined ? gespeichert : (basis?.kurzprofil ?? '')).replace(/\s+/g, ' ').trim()
  const weichtAb = text.replace(/\s+/g, ' ').trim() !== vorlage

  useEffect(() => {
    onOffen(weichtAb || arbeitet || speichert)
    return () => onOffen(false)
  }, [onOffen, weichtAb, arbeitet, speichert])

  async function speichern(): Promise<boolean> {
    if (!userId || speichert || arbeitet) return false
    setSpeichert(true)
    setGesichert(null)
    const ergebnis = await speichereProfiltext(bewerbung.id, userId, text)
    setSpeichert(false)
    if (ergebnis.art === 'ok') {
      setText(ergebnis.dokument.kurzprofil)
      onFassung(ergebnis.dokument)
      setGesichert('Profiltext gespeichert. Er gilt nur für diese Bewerbung.')
      return true
    }
    onHinweis(ergebnis.text)
    return false
  }

  async function neuSchreiben() {
    if (!userId || arbeitet || speichert) return
    if (text.trim() && !window.confirm('Die KI ersetzt den aktuellen Profiltext und speichert ihn für diese Bewerbung. Fortfahren?')) return
    setArbeitet(true)
    setGesichert(null)
    const ergebnis = await passeLebenslaufFuerBewerbung(bewerbung.id, userId, {
      kurzprofil: text,
      kommentar,
    })
    setArbeitet(false)
    if (ergebnis.art === 'ok') {
      setText(ergebnis.dokument.kurzprofil)
      setKommentar('')
      onFassung(ergebnis.dokument)
      setGesichert('Neuer Profiltext ist da. Du kannst ihn noch ändern.')
      return
    }
    if (ergebnis.art === 'hinweis') onHinweis(ergebnis.text)
    else onHinweis('Die Anmeldung ist abgelaufen. Bitte neu anmelden und es noch einmal versuchen.')
  }

  async function alsPdf() {
    const ziel = `/bewerbung/${bewerbung.id}/lebenslauf`
    if (!(weichtAb || gespeichert === undefined)) {
      window.open(ziel, '_blank', 'noopener')
      return
    }
    // Den Tab sofort beim Klick öffnen und erst danach speichern, sonst blockiert ihn der Browser als Pop-up.
    const tab = window.open('', '_blank')
    if (!(await speichern())) {
      tab?.close()
      return
    }
    if (tab) {
      tab.opener = null
      tab.location.href = ziel
    } else {
      onHinweis('Der Browser hat das neue Fenster blockiert. Erlaube Pop-ups für diese Seite und klick noch einmal auf „Lebenslauf als PDF“.')
    }
  }

  /** Word-Datei mit dem Profiltext dieser Bewerbung, im Format aus dem Menü Lebenslauf. */
  async function alsWord() {
    if (!basis) return
    setWordLaeuft(true)
    try {
      const { erzeugeLebenslaufWord } = await import('../../lib/lebenslaufWord')
      const { speichereDatei } = await import('../../lib/word')
      const blob = await erzeugeLebenslaufWord(
        name,
        kontakt,
        { ...basis, kurzprofil: text.trim() },
        foto.bild ? new Uint8Array(await foto.bild.arrayBuffer()) : null,
      )
      speichereDatei(blob, dateiname('lebenslauf', bewerbung.firma, 'docx'))
    } catch (grund) {
      console.error('Word-Export Lebenslauf zur Stelle', grund)
      onHinweis('Die Word-Datei konnte nicht erstellt werden. Lade die Seite neu (Strg+F5) und versuch es noch einmal. Als Ausweg geht „Lebenslauf als PDF“.')
    } finally {
      setWordLaeuft(false)
    }
  }

  return (
    <section id="lebenslauf" className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold">Lebenslauf für diese Stelle</h2>
        <p className="mt-1 text-sm text-gray-600">
          Passe den Profiltext an die Stelle an. Deine Stationen, Ausbildung und Kenntnisse bleiben erhalten.
        </p>
      </div>

      {!basis && !geladen ? (
        <p className="text-sm text-gray-600">Lebenslauf wird geladen …</p>
      ) : !basis ? (
        <p className="text-sm text-gray-600">
          Erstelle zuerst im Bereich Lebenslauf eine Fassung. Ihr Profiltext dient als Vorlage.
        </p>
      ) : (
        <>
          <Eingabefeld label="Profiltext" hinweis="Ein kurzer Absatz, höchstens 600 Zeichen. Er gilt nur für diese Bewerbung.">
            <textarea
              value={text}
              maxLength={600}
              rows={4}
              disabled={arbeitet || speichert}
              onChange={(event) => {
                setText(event.target.value)
                setGesichert(null)
              }}
              className={eingabeKlassen}
            />
          </Eingabefeld>
          <Eingabefeld label="Was soll anders werden?" hinweis="Optional. Wird nur beim Neu-Schreiben mitgeschickt.">
            <input
              value={kommentar}
              maxLength={500}
              disabled={arbeitet || speichert}
              onChange={(event) => setKommentar(event.target.value)}
              placeholder="z. B. kürzer, die Leitung stärker nennen"
              className={eingabeKlassen}
            />
          </Eingabefeld>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void speichern()}
              disabled={arbeitet || speichert || !weichtAb}
              className="rounded-md bg-petrol px-4 py-2 text-sm font-medium text-white hover:bg-petrol-dunkel disabled:opacity-50"
            >
              {speichert ? 'Wird gespeichert …' : 'Profiltext speichern'}
            </button>
            <button
              type="button"
              onClick={() => void neuSchreiben()}
              disabled={arbeitet || speichert}
              className="rounded-md border border-petrol px-4 py-2 text-sm font-medium text-petrol hover:bg-petrol-hell disabled:opacity-50"
            >
              {arbeitet ? 'Wird geschrieben …' : 'Neu schreiben lassen'}
            </button>
            {weichtAb || gespeichert === undefined ? (
              <button
                type="button"
                onClick={() => void alsPdf()}
                disabled={arbeitet || speichert}
                className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium hover:bg-gray-50 disabled:opacity-50"
              >
                Speichern und als PDF
              </button>
            ) : (
              // Ein echter Link: Den blockiert kein Browser und er kann nicht still scheitern.
              <a
                href={`/bewerbung/${bewerbung.id}/lebenslauf`}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium hover:bg-gray-50"
              >
                Lebenslauf als PDF ↗
              </a>
            )}
            <button
              type="button"
              onClick={() => void alsWord()}
              disabled={arbeitet || speichert || wordLaeuft}
              className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium hover:bg-gray-50 disabled:opacity-50"
            >
              {wordLaeuft ? 'Wird erstellt …' : 'Lebenslauf als Word'}
            </button>
          </div>
          {gesichert && <p role="status" className="text-sm text-green-800">{gesichert}</p>}
          {/* cv-vorschau verkleinert das A4-Blatt auf die Spaltenbreite, statt es abzuschneiden. */}
          <div className="cv-vorschau">
            <LebenslaufBlatt name={name} kontakt={kontakt} dokument={{ ...basis, kurzprofil: text.trim() }} fotoUrl={foto.url} />
          </div>
        </>
      )}
    </section>
  )
}
