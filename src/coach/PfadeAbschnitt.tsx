import { useState } from 'react'
import { Link } from 'react-router'
import { datumInTagen, formatiereDatum } from '../lib/datum'
import type { Etappe, Idee, PfadAenderung, PfadEntscheidung, PfadPruefungErfolg, PfadVorschlagErfolg, Rueckmeldung } from '../types'
import { PFAD_GRENZE, PFAD_RICHTWERT, PRUEF_ABSTAND_TAGE } from '../types'
import { gruppiereIdeen } from './ideen'
import { feld, knopf, knopfLeise } from './klassen'
import { pfadStand, pruefGrund } from './pfade'
import { EtappenListe } from './EtappenListe'
import { Bahn } from './Sternkarte'
import { Zukunftspruefung } from './Zukunftspruefung'

const ENTSCHEIDUNG_TEXT: Record<PfadEntscheidung, { knopf: string; war: string }> = {
  weiter: { knopf: 'Weiter so', war: 'Weiter so' },
  anpassen: { knopf: 'Anpassen und weiter', war: 'Angepasst' },
  beenden: { knopf: 'Pfad beenden', war: 'Beendet' },
}

interface Props {
  ideen: Idee[]
  rueckmeldungen: Rueckmeldung[]
  onFestlegen: (idee: Idee) => void
  onLoesen: (idee: Idee) => void
  onHaupt: (idee: Idee) => void
  onSpeichern: (idee: Idee, aenderung: PfadAenderung) => void
  /** Entwurf der KI für Hypothese, Test und Abbruchkriterium. null, wenn es nicht geklappt hat. */
  onVorschlag: (idee: Idee) => Promise<PfadVorschlagErfolg | null>
  /** Die KI liest die Rückmeldungen des Pfads. null, wenn es nicht geklappt hat. */
  onPruefungLesen: (idee: Idee) => Promise<PfadPruefungErfolg | null>
  onPruefung: (idee: Idee, entscheidung: PfadEntscheidung, notiz: string) => void
  /** Speichert die Etappen still, ohne Erfolgsmeldung: Abhaken soll nicht jedes Mal eine Meldung auslösen. */
  onEtappen: (idee: Idee, etappen: Etappe[]) => void
  /** Der Coach entwickelt die Strategie. Das Ergebnis wird gleich gespeichert. */
  onStrategie: (idee: Idee) => void
  /** Die KI schreibt den Absatz oben auf dem Lebenslauf für diesen Pfad. null, wenn es nicht geklappt hat. */
  onProfiltext: (idee: Idee, bisher: string) => Promise<string | null>
  speichertId: string | null
  /** Für welchen Pfad die KI gerade arbeitet. */
  kiFuer: string | null
  gesperrt: boolean
  /** Bestätigte Stärken und Erfahrung der Person, für die Zukunftsprüfung. */
  staerken: string[]
  erfahrung: string
}

/**
 * Die festgelegten Pfade: bis zu drei Ziele aus dem Zielpool, jedes mit Hypothese, Test, Abbruchkriterium
 * und Prüfdatum. Bewerbungen zählen auf den Pfad, zu dem sie gehören.
 */
export function PfadeAbschnitt({ ideen, rueckmeldungen, onFestlegen, speichertId, gesperrt, ...rest }: Props) {
  const gruppen = gruppiereIdeen(ideen)
  const kandidaten = gruppen.erforschen.filter((idee) => !idee.pfad_seit)
  const voll = gruppen.pfade.length >= PFAD_GRENZE
  const ueberRichtwert = gruppen.pfade.length >= PFAD_RICHTWERT
  const ohnePfad = rueckmeldungen.filter((eintrag) => !eintrag.pfad_id && eintrag.status !== 'Entwurf').length

  return (
    <section id="pfade" className="scroll-mt-24 space-y-4">
      <div>
        <h2 className="text-xl font-semibold">Deine Pfade</h2>
        <p className="mt-1 text-sm text-gray-600">
          Hier legst du dich fest. Ein Pfad reicht, drei sind ein guter Richtwert, mehr sind möglich. Ein Pfad ist kein Urteil fürs Leben,
          sondern ein Versuch mit Ansage. Du sagst, warum du glaubst, dass er passt, wie du das günstig prüfst und woran
          du merkst, dass er nicht trägt. Stellensuche, Bewerbungen und Gespräche laufen danach je Pfad.
        </p>
      </div>

      {gruppen.pfade.length === 0 ? (
        <p className="rounded-md bg-gray-50 px-3 py-2 text-sm text-gray-700">
          Noch kein Pfad festgelegt.{' '}
          {kandidaten.length === 0
            ? 'Hake zuerst im Zielpool an, was du genauer ansehen willst.'
            : 'Such dir unten aus dem Zielpool aus, womit du ernst machst.'}
        </p>
      ) : (
        <div className="space-y-4">
          {gruppen.pfade.map((idee) => (
            <PfadKarte
              key={idee.id}
              idee={idee}
              einziger={gruppen.pfade.length === 1}
              rueckmeldungen={rueckmeldungen}
              speichert={speichertId === idee.id}
              gesperrt={gesperrt}
              {...rest}
            />
          ))}
        </div>
      )}

      {gruppen.pfade.length > 0 && ohnePfad > 0 && (
        <p className="text-sm text-gray-600">
          {ohnePfad === 1 ? 'Eine Bewerbung gehört' : `${ohnePfad} Bewerbungen gehören`} noch zu keinem Pfad. Im{' '}
          <Link to="/" className="text-petrol underline">
            Tracker
          </Link>{' '}
          oder an der Bewerbung zuordnen, dann zählen sie hier mit.
        </p>
      )}

      {kandidaten.length > 0 && (
        <div className="space-y-2 rounded-lg border border-dashed border-gray-300 bg-white p-4">
          <h3 className="font-semibold">Aus dem Zielpool festlegen</h3>
          {voll ? (
            <p className="text-sm text-gray-600">
              {PFAD_GRENZE} Pfade sind die Obergrenze. Beende einen, bevor du einen neuen aufnimmst.
            </p>
          ) : (
            ueberRichtwert && (
              <p className="text-sm text-gray-600">
                Du verfolgst schon {gruppen.pfade.length} Pfade. Ein weiterer geht, aber jeder zusätzliche nimmt den anderen
                Zeit. Prüf, ob dafür einer zurück in den Zielpool kann.
              </p>
            )
          )}
          <ul className="space-y-2">
            {kandidaten.map((idee) => (
              <li key={idee.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="min-w-0">
                  <span className="font-medium">{idee.titel}</span>
                  {idee.stern_satz && <span className="block text-gray-600">{idee.stern_satz}</span>}
                </span>
                <button
                  type="button"
                  onClick={() => onFestlegen(idee)}
                  disabled={voll || gesperrt || speichertId === idee.id}
                  className={knopf}
                >
                  {speichertId === idee.id ? 'Wird festgelegt …' : 'Als Pfad festlegen'}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

interface KarteProps extends Omit<Props, 'ideen' | 'onFestlegen' | 'speichertId'> {
  idee: Idee
  einziger: boolean
  speichert: boolean
}

function PfadKarte({
  idee,
  einziger,
  rueckmeldungen,
  onLoesen,
  onHaupt,
  onSpeichern,
  onVorschlag,
  onPruefungLesen,
  onPruefung,
  onEtappen,
  onStrategie,
  onProfiltext,
  speichert,
  kiFuer,
  gesperrt,
  staerken,
  erfahrung,
}: KarteProps) {
  const [profiltext, setProfiltext] = useState(idee.profiltext)
  const [schreibtProfil, setSchreibtProfil] = useState(false)
  const [hypothese, setHypothese] = useState(idee.hypothese)
  const [test, setTest] = useState(idee.test)
  const [abbruch, setAbbruch] = useState(idee.abbruch)
  const [pruefenAm, setPruefenAm] = useState(idee.pruefen_am ?? '')
  const [entwurfDa, setEntwurfDa] = useState(false)
  const [lesung, setLesung] = useState<PfadPruefungErfolg | null>(null)
  const [pruefungOffen, setPruefungOffen] = useState(false)
  const [notiz, setNotiz] = useState('')

  const stand = pfadStand(idee, rueckmeldungen)
  const grund = pruefGrund(idee, rueckmeldungen)
  const kiArbeitet = kiFuer === idee.id
  const blockiert = speichert || gesperrt
  const geaendert =
    hypothese !== idee.hypothese ||
    test !== idee.test ||
    abbruch !== idee.abbruch ||
    pruefenAm !== (idee.pruefen_am ?? '') ||
    profiltext !== idee.profiltext
  const unvollstaendig = !idee.hypothese.trim() || !idee.test.trim() || !idee.abbruch.trim()

  async function vorschlagen() {
    const entwurf = await onVorschlag(idee)
    if (!entwurf) return
    // Nur leere Felder füllen. Was die Person schon geschrieben hat, bleibt stehen.
    if (!hypothese.trim()) setHypothese(entwurf.hypothese)
    if (!test.trim()) setTest(entwurf.test)
    if (!abbruch.trim()) setAbbruch(entwurf.abbruch)
    setEntwurfDa(true)
  }

  async function lesen() {
    setPruefungOffen(true)
    const ergebnis = await onPruefungLesen(idee)
    if (ergebnis) setLesung(ergebnis)
  }

  function entscheiden(entscheidung: PfadEntscheidung) {
    if (entscheidung === 'beenden') {
      const sicher = window.confirm(
        `„${idee.titel}“ als Pfad beenden? Das Ziel wird zurückgestellt. Bewerbungen und Notizen dazu bleiben erhalten.`,
      )
      if (!sicher) return
    }
    onPruefung(idee, entscheidung, notiz.trim())
    // Die Karte bleibt stehen (außer bei „beenden“), deshalb hier von Hand aufräumen.
    setPruefungOffen(false)
    setLesung(null)
    setNotiz('')
    if (entscheidung !== 'beenden') setPruefenAm(datumInTagen(PRUEF_ABSTAND_TAGE))
  }

  function speichern() {
    const werte = { hypothese: hypothese.trim(), test: test.trim(), abbruch: abbruch.trim() }
    setHypothese(werte.hypothese)
    setTest(werte.test)
    setAbbruch(werte.abbruch)
    setProfiltext(profiltext.trim())
    onSpeichern(idee, { ...werte, pruefen_am: pruefenAm || null, profiltext: profiltext.trim() })
  }

  async function profilSchreiben() {
    setSchreibtProfil(true)
    const text = await onProfiltext(idee, profiltext)
    setSchreibtProfil(false)
    if (text) setProfiltext(text)
  }

  return (
    <article
      className={`space-y-4 rounded-lg border bg-white p-4 ${grund ? 'border-orange' : idee.pfad_haupt ? 'border-petrol' : 'border-gray-200'}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-medium text-petrol">
            {idee.pfad_haupt ? 'Hauptpfad' : 'Pfad'} · festgelegt am {formatiereDatum(idee.pfad_seit)}
          </p>
          <h3 className="text-lg font-semibold">{idee.titel}</h3>
          <p className="mt-1 text-sm text-gray-700">
            <span className="font-medium">Stern. </span>
            {idee.stern_satz}
          </p>
        </div>
        {!idee.pfad_haupt && !einziger && (
          <button type="button" onClick={() => onHaupt(idee)} disabled={blockiert} className={knopfLeise}>
            Zum Hauptpfad machen
          </button>
        )}
      </div>

      <Bahn strecke={idee.strecke} etappen={idee.etappen} haupt={idee.pfad_haupt} />

      <EtappenListe
        etappen={idee.etappen}
        onAenderung={(etappen) => onEtappen(idee, etappen)}
        onEntwickeln={() => onStrategie(idee)}
        entwickelt={kiArbeitet && !pruefungOffen}
        gesperrt={blockiert}
      />

      <Zukunftspruefung idee={idee} staerken={staerken} erfahrung={erfahrung} gesperrt={blockiert} />

      <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
        <Zahl name="Bewerbungen" wert={stand.bewerbungen} />
        <Zahl name="Gespräche" wert={stand.gespraeche} />
        <Zahl name="Absagen" wert={stand.absagen} />
        <Zahl name="Zusagen" wert={stand.zusagen} />
      </dl>

      {grund && !pruefungOffen && (
        <div className="rounded-md bg-amber-50 p-3 text-sm text-amber-950">
          <p className="font-medium">Zeit, diesen Pfad anzusehen.</p>
          <p className="mt-1">
            {grund === 'datum'
              ? `Das Prüfdatum (${formatiereDatum(idee.pruefen_am)}) ist erreicht.`
              : 'Seit dem letzten Blick kam eine Absage, eine Zusage oder ein Gespräch dazu.'}{' '}
            Trägt deine Annahme noch?
          </p>
          <button type="button" onClick={() => setPruefungOffen(true)} className={`${knopf} mt-2`}>
            Pfad prüfen
          </button>
        </div>
      )}

      {unvollstaendig && !entwurfDa && (
        <p className="text-sm text-gray-600">
          Ein Pfad ohne Annahme lässt sich nicht prüfen. Füll die drei Felder aus oder lass dir einen Entwurf geben.
        </p>
      )}

      <div className="grid gap-3 md:grid-cols-3">
        <label className="block text-sm">
          <span className="mb-1 block font-medium">Ich glaube, das passt, weil …</span>
          <textarea value={hypothese} onChange={(e) => setHypothese(e.target.value)} rows={4} className={feld} disabled={blockiert} />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium">So prüfe ich das günstig</span>
          <textarea value={test} onChange={(e) => setTest(e.target.value)} rows={4} className={feld} disabled={blockiert} />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium">Daran merke ich, dass es nicht trägt</span>
          <textarea value={abbruch} onChange={(e) => setAbbruch(e.target.value)} rows={4} className={feld} disabled={blockiert} />
        </label>
      </div>
      {entwurfDa && geaendert && (
        <p className="text-sm text-gray-600">
          Der Entwurf stammt von der KI und ist noch nicht gespeichert. Ändere, was nicht stimmt. Es ist deine Annahme.
        </p>
      )}

      <details className="rounded-md border border-gray-200 p-3 text-sm" open={Boolean(idee.profiltext)}>
        <summary className="cursor-pointer font-medium">Lebenslauf für diesen Pfad</summary>
        <div className="mt-3 space-y-2">
          <p className="text-gray-600">
            Der Absatz oben auf deinem Lebenslauf, zugeschnitten auf diesen Pfad. Stationen und Ausbildung bleiben, wie sie
            sind. Bewerbungen zu diesem Pfad starten mit diesem Absatz als Vorlage.
          </p>
          <label className="block">
            <span className="sr-only">Profiltext für diesen Pfad</span>
            <textarea
              value={profiltext}
              onChange={(e) => setProfiltext(e.target.value.slice(0, 600))}
              rows={4}
              className={feld}
              disabled={blockiert || schreibtProfil}
              placeholder="Leer heißt: Es gilt der allgemeine Absatz aus dem Menü Lebenslauf."
            />
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => void profilSchreiben()} disabled={blockiert || schreibtProfil} className={knopfLeise}>
              {schreibtProfil ? 'Wird geschrieben …' : 'Von der KI schreiben lassen'}
            </button>
            {idee.profiltext && profiltext === idee.profiltext && (
              <a href={`/lebenslauf/druck?pfad=${idee.id}`} target="_blank" rel="noopener noreferrer" className="font-medium text-petrol underline">
                Lebenslauf für diesen Pfad als PDF
              </a>
            )}
            {profiltext !== idee.profiltext && <span className="text-gray-600">Noch nicht gespeichert. Unten auf „Speichern“.</span>}
          </div>
        </div>
      </details>

      <div className="flex flex-wrap items-end gap-3">
        <label className="block text-sm">
          <span className="mb-1 block font-medium">Wieder ansehen am</span>
          <input type="date" value={pruefenAm} onChange={(e) => setPruefenAm(e.target.value)} className={feld} disabled={blockiert} />
        </label>
        {geaendert && (
          <button type="button" onClick={speichern} disabled={blockiert} className={knopf}>
            {speichert ? 'Wird gespeichert …' : 'Speichern'}
          </button>
        )}
        <button type="button" onClick={() => void vorschlagen()} disabled={blockiert} className={knopfLeise}>
          {kiArbeitet && !pruefungOffen ? 'Die KI denkt mit …' : 'Entwurf von der KI'}
        </button>
        <Link to={`/stellensuche?pfad=${idee.id}`} className="py-2 text-sm font-medium text-petrol underline">
          Stellen für diesen Pfad suchen
        </Link>
      </div>

      {pruefungOffen ? (
        <div className="space-y-3 rounded-md border border-gray-200 bg-papier/40 p-3 text-sm">
          <h4 className="font-titel text-base font-semibold text-petrol-dunkel">Pfad-Prüfung</h4>
          <p className="text-gray-700">
            Drei Fragen: Was ist seit dem letzten Blick passiert? Stützt das deine Annahme oder nicht? Ist dein
            Abbruchkriterium erreicht?
          </p>

          {lesung ? (
            <div className="space-y-2 rounded-md bg-white p-3">
              <p className="text-xs font-medium text-orange-800">Lesart der KI. Du entscheidest.</p>
              <p>{lesung.lesart}</p>
              {lesung.muster.length > 0 && (
                <ul className="list-disc space-y-1 pl-5">
                  {lesung.muster.map((muster, index) => (
                    <li key={index}>{muster}</li>
                  ))}
                </ul>
              )}
              <p>
                <span className="font-medium">Empfehlung: {ENTSCHEIDUNG_TEXT[lesung.empfehlung].knopf}. </span>
                {lesung.begruendung}
              </p>
              {lesung.naechster_schritt && (
                <p>
                  <span className="font-medium">Nächster Schritt. </span>
                  {lesung.naechster_schritt}
                </p>
              )}
            </div>
          ) : (
            <button type="button" onClick={() => void lesen()} disabled={blockiert} className={knopfLeise}>
              {kiArbeitet ? 'Die KI liest die Rückmeldungen …' : 'Rückmeldungen von der KI lesen lassen'}
            </button>
          )}

          <label className="block">
            <span className="mb-1 block font-medium">Deine Notiz zur Entscheidung (optional)</span>
            <textarea value={notiz} onChange={(e) => setNotiz(e.target.value)} rows={2} className={feld} disabled={blockiert} />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => entscheiden('weiter')} disabled={blockiert} className={knopf}>
              {ENTSCHEIDUNG_TEXT.weiter.knopf}
            </button>
            <button type="button" onClick={() => entscheiden('anpassen')} disabled={blockiert} className={knopfLeise}>
              {ENTSCHEIDUNG_TEXT.anpassen.knopf}
            </button>
            <button type="button" onClick={() => entscheiden('beenden')} disabled={blockiert} className={knopfLeise}>
              {ENTSCHEIDUNG_TEXT.beenden.knopf}
            </button>
            <button type="button" onClick={() => setPruefungOffen(false)} className="px-2 text-sm underline">
              Später
            </button>
          </div>
          <p className="text-xs text-gray-500">
            „Anpassen“ heißt: Stern, Annahme oder Test oben ändern und speichern. Danach rückt das Prüfdatum vier Wochen
            weiter.
          </p>
        </div>
      ) : (
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {!grund && (
            <button type="button" onClick={() => setPruefungOffen(true)} className="text-petrol underline">
              Jetzt schon prüfen
            </button>
          )}
          <button type="button" onClick={() => onLoesen(idee)} disabled={blockiert} className="text-gray-600 underline disabled:opacity-50">
            Zurück in den Zielpool
          </button>
        </div>
      )}

      {idee.pruefungen.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer text-gray-600">Bisherige Prüfungen ({idee.pruefungen.length})</summary>
          <ul className="mt-2 space-y-1">
            {[...idee.pruefungen].reverse().map((pruefung) => (
              <li key={pruefung.am}>
                <span className="font-medium">
                  {formatiereDatum(pruefung.am)} · {ENTSCHEIDUNG_TEXT[pruefung.entscheidung].war}
                </span>
                {pruefung.notiz && <span className="text-gray-700"> · {pruefung.notiz}</span>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </article>
  )
}

function Zahl({ name, wert }: { name: string; wert: number }) {
  return (
    <div className="rounded-md bg-gray-50 px-3 py-2">
      <dt className="text-xs text-gray-500">{name}</dt>
      <dd className="text-lg font-semibold">{wert}</dd>
    </div>
  )
}
