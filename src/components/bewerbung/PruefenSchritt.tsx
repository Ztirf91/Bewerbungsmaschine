import { useState } from 'react'
import type { Bewerbung, EigenerBeleg, Kreativitaet, LueckenEntscheidung, LueckenUmgang, Passungsplan } from '../../types'
import { eingabeKlassen } from '../Eingabefeld'
import { KreativitaetAuswahl } from '../KreativitaetAuswahl'
import { staerkeSchluessel } from '../../lib/staerke'
import { StaerkeMarke } from './StaerkeMarke'

const URTEIL: Record<string, { urteil: string; satz: string; farbe: string; punkt: string }> = {
  hoch: {
    urteil: 'Aussichtsreich',
    satz: 'Dein Profil deckt die wichtigsten Anforderungen ab. Eine Bewerbung lohnt sich.',
    farbe: 'border-green-300 bg-green-50 text-green-950',
    punkt: 'bg-green-500',
  },
  mittel: {
    urteil: 'Machbar',
    satz: 'Vieles passt, einiges musst du überbrücken. Entscheide unten, wie der Brief mit den Lücken umgeht.',
    farbe: 'border-amber-300 bg-amber-50 text-amber-950',
    punkt: 'bg-amber-500',
  },
  gering: {
    urteil: 'Eher schwierig',
    satz: 'Wichtige Anforderungen sind nicht belegt. Überleg, ob sich der Aufwand lohnt, bevor das Anschreiben entsteht.',
    farbe: 'border-red-300 bg-red-50 text-red-950',
    punkt: 'bg-red-500',
  },
}

const UMGANG: { id: LueckenUmgang; name: string; heisst: string }[] = [
  { id: 'ueberbruecken', name: 'Überbrücken', heisst: 'Der Brief zeigt mit verwandter Erfahrung, dass du das kannst, ohne die Lücke zu nennen.' },
  { id: 'ansprechen', name: 'Offen ansprechen', heisst: 'Ein ruhiger, ehrlicher Satz dazu und was du stattdessen mitbringst.' },
  { id: 'weglassen', name: 'Weglassen', heisst: 'Kommt im Brief nicht vor.' },
]

export interface SchreibAuftrag {
  kreativitaet: Kreativitaet
  wuensche: string
  luecken_plan: LueckenEntscheidung[]
  eigene_belege: EigenerBeleg[]
}

interface Props {
  bewerbung: Bewerbung
  hatAnschreiben: boolean
  startKreativitaet: Kreativitaet
  schreibt: boolean
  onSchreiben: (auftrag: SchreibAuftrag) => void
  onWeiter: () => void
}

function startEntscheidungen(plan: Passungsplan | null): LueckenEntscheidung[] {
  return (plan?.luecken ?? []).map((luecke) => {
    const frueher = plan?.luecken_plan?.find((eintrag) => eintrag.luecke === luecke)
    return { luecke, umgang: frueher?.umgang ?? 'ueberbruecken', beleg: frueher?.beleg ?? '' }
  })
}

function startBelege(plan: Passungsplan | null): Record<string, string> {
  const belege: Record<string, string> = {}
  for (const eintrag of plan?.eigene_belege ?? []) belege[eintrag.anforderung] = eintrag.beleg
  return belege
}

/**
 * Schritt 1: Erst sehen, wie gut die Stelle passt, dann entscheiden, wie der Brief mit Lücken umgeht.
 * Das Anschreiben entsteht erst auf Knopfdruck, mit diesen Entscheidungen.
 */
export function PruefenSchritt({ bewerbung, hatAnschreiben, startKreativitaet, schreibt, onSchreiben, onWeiter }: Props) {
  const plan = bewerbung.passungsplan
  const [entscheidungen, setEntscheidungen] = useState<LueckenEntscheidung[]>(() => startEntscheidungen(plan))
  const [belege, setBelege] = useState<Record<string, string>>(() => startBelege(plan))
  const [offen, setOffen] = useState<Record<string, boolean>>({})
  const [wuensche, setWuensche] = useState(plan?.hinweise ?? '')
  const [kreativitaet, setKreativitaet] = useState<Kreativitaet>(startKreativitaet)

  const zuordnung = plan?.zuordnung ?? []
  const stufe = plan?.passung ? URTEIL[plan.passung] : undefined
  const direkt = zuordnung.filter((z) => staerkeSchluessel(z.staerke) === 'direkt').length
  const uebertragbar = zuordnung.filter((z) => staerkeSchluessel(z.staerke) === 'uebertragbar').length

  function entscheide(index: number, aenderung: Partial<LueckenEntscheidung>) {
    setEntscheidungen((alt) => alt.map((eintrag, i) => (i === index ? { ...eintrag, ...aenderung } : eintrag)))
  }

  function schreiben() {
    onSchreiben({
      kreativitaet,
      wuensche: wuensche.trim(),
      luecken_plan: entscheidungen.map((eintrag) => ({ ...eintrag, beleg: eintrag.beleg.trim() })),
      eigene_belege: Object.entries(belege)
        .map(([anforderung, beleg]) => ({ anforderung, beleg: beleg.trim() }))
        .filter((eintrag) => eintrag.beleg),
    })
  }

  if (!plan && !bewerbung.job_text) {
    return (
      <section className="rounded-xl border border-gray-200 bg-white p-5 text-sm text-gray-700">
        <h2 className="text-lg font-semibold text-gray-900">Keine Prüfung möglich</h2>
        <p className="mt-1">
          Dieser Eintrag wurde von Hand angelegt, ohne Text der Stellenanzeige. Ohne Anzeige kann die App weder die Passung
          prüfen noch ein Anschreiben schreiben. Leg die Stelle über „Neue Bewerbung“ mit dem Anzeigentext an, wenn du das
          brauchst.
        </p>
      </section>
    )
  }

  return (
    <div className="space-y-6">
      {stufe && (
        <section className={`rounded-xl border-2 p-5 ${stufe.farbe}`} aria-labelledby="urteil-titel">
          <p className="text-sm font-medium opacity-80">Bin ich ein aussichtsreicher Kandidat?</p>
          <p id="urteil-titel" className="mt-1 flex items-center gap-2 font-titel text-2xl font-bold">
            <span className={`size-3.5 rounded-full ${stufe.punkt}`} aria-hidden="true" />
            {stufe.urteil}
          </p>
          <p className="mt-1">{stufe.satz}</p>
          {zuordnung.length > 0 && (
            <p className="mt-2 text-sm">
              <strong>{direkt}</strong> von {zuordnung.length} Kernanforderungen belegt
              {uebertragbar > 0 && (
                <>
                  , <strong>{uebertragbar}</strong> mit übertragbarer Erfahrung
                </>
              )}
              {entscheidungen.length > 0 && (
                <>
                  , <strong>{entscheidungen.length}</strong> {entscheidungen.length === 1 ? 'Lücke' : 'Lücken'}
                </>
              )}
              .
            </p>
          )}
          <p className="mt-2 text-xs opacity-70">Einschätzung der KI aus Anzeige und Lebenslauf. Keine Garantie, aber ein Anhaltspunkt.</p>
        </section>
      )}

      {zuordnung.length > 0 && (
        <section className="rounded-xl border border-gray-200 bg-white p-5">
          <h2 className="text-lg font-semibold">Was die Stelle verlangt und was du vorweisen kannst</h2>
          <p className="mt-1 text-sm text-gray-600">
            Stimmt ein Beleg nicht oder fehlt einer, den du hast? Trag ihn nach. Der Brief nutzt deine Angabe wie deinen
            Lebenslauf.
          </p>
          <ul className="mt-4 divide-y divide-gray-100">
            {zuordnung.map((z) => {
              const eigen = belege[z.anforderung] ?? ''
              const zeigeFeld = offen[z.anforderung] || eigen !== ''
              return (
                <li key={z.anforderung} className="grid gap-x-6 gap-y-1 py-3 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto]">
                  <p className="font-medium">{z.anforderung}</p>
                  <div className="text-sm text-gray-700">
                    <p>{z.beleg || <span className="text-gray-500">Im Lebenslauf steht dazu nichts.</span>}</p>
                    {zeigeFeld ? (
                      <label className="mt-2 block">
                        <span className="mb-1 block text-xs font-medium text-gray-600">Dein eigener Beleg</span>
                        <textarea
                          value={eigen}
                          onChange={(event) => setBelege((alt) => ({ ...alt, [z.anforderung]: event.target.value }))}
                          rows={2}
                          disabled={schreibt}
                          placeholder="Wo, was genau, mit welchem Ergebnis?"
                          className={`${eingabeKlassen} text-sm`}
                        />
                      </label>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setOffen((alt) => ({ ...alt, [z.anforderung]: true }))}
                        className="mt-1 text-sm text-petrol underline"
                      >
                        {z.beleg ? 'Besseren Beleg nachtragen' : 'Beleg nachtragen'}
                      </button>
                    )}
                  </div>
                  <div>
                    <StaerkeMarke staerke={z.staerke} />
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {entscheidungen.length > 0 && (
        <section className="rounded-xl border border-gray-200 bg-white p-5">
          <h2 className="text-lg font-semibold">Lücken: Wie soll der Brief damit umgehen?</h2>
          <p className="mt-1 text-sm text-gray-600">
            Die KI sieht nur deinen Lebenslauf. Hast du etwas doch gemacht, schreib es dazu, dann ist es keine Lücke mehr.
          </p>
          <ul className="mt-4 space-y-4">
            {entscheidungen.map((eintrag, index) => (
              <li key={eintrag.luecke} className="rounded-lg border border-gray-200 p-3">
                <p className="font-medium">{eintrag.luecke}</p>
                <div className="mt-2 flex flex-wrap gap-1" role="radiogroup" aria-label={`Umgang mit: ${eintrag.luecke}`}>
                  {UMGANG.map((wahl) => (
                    <button
                      key={wahl.id}
                      type="button"
                      role="radio"
                      aria-checked={eintrag.umgang === wahl.id}
                      disabled={schreibt}
                      onClick={() => entscheide(index, { umgang: wahl.id })}
                      className={[
                        'rounded-full border px-3 py-1 text-sm disabled:opacity-50',
                        eintrag.umgang === wahl.id ? 'border-petrol bg-petrol text-white' : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50',
                      ].join(' ')}
                    >
                      {wahl.name}
                    </button>
                  ))}
                </div>
                <p className="mt-1 text-xs text-gray-600">{UMGANG.find((wahl) => wahl.id === eintrag.umgang)?.heisst}</p>
                {eintrag.umgang !== 'weglassen' && (
                  <label className="mt-2 block">
                    <span className="mb-1 block text-xs font-medium text-gray-600">Das kann ich dazu doch vorweisen (optional)</span>
                    <input
                      value={eintrag.beleg}
                      onChange={(event) => entscheide(index, { beleg: event.target.value })}
                      disabled={schreibt}
                      placeholder="z. B. Projekt, Kurs, Aufgabe, die nicht im Lebenslauf steht"
                      className={`${eingabeKlassen} text-sm`}
                    />
                  </label>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {plan && (plan.firma_bezug?.length || plan.unterschaetzte_belege?.length || plan.roter_faden || plan.kernbotschaft) ? (
        <details className="rounded-xl border border-gray-200 bg-white p-5 text-sm">
          <summary className="cursor-pointer text-base font-semibold">Worauf der Brief aufbaut</summary>
          <div className="mt-3 grid gap-4 md:grid-cols-2">
            {plan.kernbotschaft && <Punkt titel="Kernbotschaft" text={plan.kernbotschaft} />}
            {plan.roter_faden && <Punkt titel="Roter Faden" text={plan.roter_faden} />}
            {plan.firma_bezug && plan.firma_bezug.length > 0 && <Liste titel="Anknüpfungspunkte aus der Anzeige" punkte={plan.firma_bezug} />}
            {plan.unterschaetzte_belege && plan.unterschaetzte_belege.length > 0 && (
              <Liste titel="Stärken, die leicht untergehen" punkte={plan.unterschaetzte_belege} />
            )}
          </div>
        </details>
      ) : null}

      <section className="rounded-xl border border-petrol-rand bg-petrol-hell/40 p-5">
        <h2 className="text-lg font-semibold">{hatAnschreiben ? 'Anschreiben mit diesen Entscheidungen neu schreiben' : 'Anschreiben schreiben lassen'}</h2>
        {!plan && (
          <p className="mt-1 text-sm text-gray-700">
            Für diese Bewerbung gibt es keine Prüfung. Die KI schreibt direkt aus Anzeige und Lebenslauf.
          </p>
        )}
        <label className="mt-3 block text-sm">
          <span className="mb-1 block font-medium">Wünsche fürs Anschreiben (optional)</span>
          <textarea
            value={wuensche}
            onChange={(event) => setWuensche(event.target.value)}
            rows={2}
            disabled={schreibt}
            placeholder="z. B. „frühester Start 1. März“, „Projekt X betonen“"
            className={eingabeKlassen}
          />
        </label>
        <div className="mt-3">
          <KreativitaetAuswahl wert={kreativitaet} onAendern={setKreativitaet} gesperrt={schreibt} />
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={schreiben}
            disabled={schreibt}
            className="rounded-md bg-petrol px-5 py-2 font-medium text-white hover:bg-petrol-dunkel disabled:opacity-50"
          >
            {schreibt ? 'Wird geschrieben …' : hatAnschreiben ? 'Neu schreiben' : 'Anschreiben schreiben'}
          </button>
          {hatAnschreiben && !schreibt && (
            <button type="button" onClick={onWeiter} className="text-sm font-medium text-petrol underline">
              Ohne Änderung weiter zum Anschreiben
            </button>
          )}
        </div>
        <p className="mt-2 text-xs text-gray-600">
          {schreibt
            ? <span className="text-schimmer font-medium">Die Maschine schreibt. Das dauert meist 30 bis 90 Sekunden, bitte lass diese Seite offen.</span>
            : hatAnschreiben
              ? 'Die jetzige Fassung wird ersetzt. Du kannst sie danach im Schritt „Schreiben“ wiederherstellen.'
              : 'Erst jetzt entsteht der Brief. Lohnt sich die Stelle nicht, kannst du die Bewerbung unten löschen.'}
        </p>
      </section>
    </div>
  )
}

function Punkt({ titel, text }: { titel: string; text: string }) {
  return (
    <div>
      <h3 className="mb-1 text-xs font-semibold tracking-wide text-gray-500 uppercase">{titel}</h3>
      <p className="text-gray-800">{text}</p>
    </div>
  )
}

function Liste({ titel, punkte }: { titel: string; punkte: string[] }) {
  return (
    <div>
      <h3 className="mb-1 text-xs font-semibold tracking-wide text-gray-500 uppercase">{titel}</h3>
      <ul className="list-disc space-y-1 pl-5 text-gray-800">
        {punkte.map((punkt) => (
          <li key={punkt}>{punkt}</li>
        ))}
      </ul>
    </div>
  )
}
