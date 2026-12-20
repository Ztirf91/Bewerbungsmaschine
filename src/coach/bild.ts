import type {
  Arm,
  BildArt,
  BildBereich,
  BildErfolg,
  BildFrage,
  BildPunkt,
  BildPunktEntwurf,
  BildStand,
  BildUrteil,
  GespraechErfolg,
  Herkunft,
  Regal,
  Rueckmeldung,
  Strecke,
  WeltKarte,
  WeltKarteErfolg,
  ZielVorschlag,
} from '../types'
import { ARME, BILD_BEREICHE, HERKUNFT_WERTE, REGALE, STRECKE_WERTE } from '../types'
import { zaehltAlsRueckmeldung } from './kreislaufStand'

export const BEREICH_TEXT: Record<BildBereich, { name: string; leer: string }> = {
  interesse: {
    name: 'Was dich interessiert',
    leer: 'Noch nichts. Worüber du gern nachdenkst, worauf du neugierig bist.',
  },
  koennen: {
    name: 'Worin du gut bist',
    leer: 'Noch nichts. Zeigt sich, wenn du von Arbeit und Hilfe erzählst.',
  },
  antrieb: {
    name: 'Was dich antreibt',
    leer: 'Noch nichts. Was Energie gibt und was „gelungen“ für dich heißen könnte.',
  },
  rahmen: { name: 'Dein Rahmen', leer: 'Ort, Zeit, Geld, Menschen, die mitzählen.' },
  grenzen: { name: 'Was nicht mehr', leer: 'Was wegfallen soll und was nicht verhandelbar ist.' },
}

/** Nach so vielen Fragen hört die KI auf zu fragen, auch wenn sie noch könnte. */
export const FRAGEN_MAX = 12

const URTEILE: readonly BildUrteil[] = ['offen', 'stimmt', 'stimmt_nicht', 'korrigiert']

function istBereich(wert: unknown): wert is BildBereich {
  return typeof wert === 'string' && (BILD_BEREICHE as readonly string[]).includes(wert)
}

function text(wert: unknown, max: number): string {
  return typeof wert === 'string' ? wert.trim().slice(0, max) : ''
}

function textListe(wert: unknown, max: number, anzahl: number): string[] {
  if (!Array.isArray(wert)) return []
  return wert.map((eintrag) => text(eintrag, max)).filter(Boolean).slice(0, anzahl)
}

function alsEntwurf(wert: unknown): BildPunktEntwurf | null {
  if (typeof wert !== 'object' || wert === null) return null
  const roh = wert as Record<string, unknown>
  const inhalt = text(roh.text, 300)
  if (!istBereich(roh.bereich) || !inhalt) return null
  const art: BildArt = roh.art === 'belegt' ? 'belegt' : 'vermutung'
  const entwurf: BildPunktEntwurf = { bereich: roh.bereich, text: inhalt, beleg: text(roh.beleg, 300), art }
  // „Können“ ist kein Wunsch und bekommt deshalb keinen Lebensbereich.
  if (roh.bereich !== 'koennen' && ARME.includes(roh.arm as Arm)) entwurf.arm = roh.arm as Arm
  return entwurf
}

function alsFrage(wert: unknown): BildFrage | null {
  if (typeof wert !== 'object' || wert === null) return null
  const roh = wert as Record<string, unknown>
  const frage = text(roh.frage, 400)
  if (!frage || !istBereich(roh.bereich)) return null
  return { frage, warum: text(roh.warum, 300), bereich: roh.bereich }
}

/** Ein Entwurf ohne einen einzigen Punkt ist unbrauchbar. Eine Antwort darf null neue Punkte bringen. */
export function pruefeBildAntwort(wert: unknown, modus: 'entwurf' | 'antwort' | 'frage'): BildErfolg | null {
  if (typeof wert !== 'object' || wert === null) return null
  const roh = wert as Record<string, unknown>
  if (!Array.isArray(roh.neue_punkte)) return null
  const punkte = roh.neue_punkte.map(alsEntwurf).filter((p): p is BildPunktEntwurf => p !== null).slice(0, 14)
  if (modus === 'entwurf' && punkte.length === 0) return null
  if (roh.naechste_frage !== null && roh.naechste_frage !== undefined && !alsFrage(roh.naechste_frage)) return null
  return { neue_punkte: punkte, naechste_frage: alsFrage(roh.naechste_frage) }
}

/** Ein Ziel aus dem Gespräch. Fehlt Titel, Stern oder Strecke, gilt es als nicht vorgeschlagen. */
export function alsZielVorschlag(wert: unknown): ZielVorschlag | null {
  if (typeof wert !== 'object' || wert === null) return null
  const roh = wert as Record<string, unknown>
  const titel = text(roh.titel, 160)
  const stern = text(roh.stern_satz, 800)
  if (!titel || !stern || !(STRECKE_WERTE as readonly string[]).includes(roh.strecke as string)) return null
  return {
    titel,
    a_satz: text(roh.a_satz, 800),
    stern_satz: stern,
    strecke: roh.strecke as Strecke,
    weil: text(roh.weil, 800),
    naechster_blick: text(roh.naechster_blick, 800),
    welt_satz: text(roh.welt_satz, 800),
    etappen: textListe(roh.etappen, 240, 7),
  }
}

/** Antwort aus dem offenen Gespräch. Ohne Antworttext ist sie unbrauchbar, Punkte und Merkzettel dürfen fehlen. */
export function pruefeGespraech(wert: unknown): GespraechErfolg | null {
  if (typeof wert !== 'object' || wert === null) return null
  const roh = wert as Record<string, unknown>
  const antwort = text(roh.antwort, 6000)
  if (!antwort) return null
  const punkte = Array.isArray(roh.neue_punkte)
    ? roh.neue_punkte.map(alsEntwurf).filter((p): p is BildPunktEntwurf => p !== null).slice(0, 3)
    : []
  return { antwort, neue_punkte: punkte, merkzettel: text(roh.merkzettel, 6000), ziel_vorschlag: alsZielVorschlag(roh.ziel_vorschlag) }
}

export function pruefeWeltKarte(wert: unknown): WeltKarteErfolg | null {
  if (typeof wert !== 'object' || wert === null) return null
  const roh = wert as Record<string, unknown>
  const alltag = text(roh.alltag, 1200)
  const einstieg = textListe(roh.einstieg, 300, 6)
  const unklar = Array.isArray(roh.unklar)
    ? roh.unklar
        .map((eintrag) => {
          const e = (typeof eintrag === 'object' && eintrag !== null ? eintrag : {}) as Record<string, unknown>
          return { frage: text(e.frage, 300), test: text(e.test, 500) }
        })
        .filter((eintrag) => eintrag.frage && eintrag.test)
        .slice(0, 4)
    : []
  if (!alltag || einstieg.length === 0 || unklar.length === 0) return null
  return {
    alltag,
    einstieg,
    wandel: text(roh.wandel, 900),
    unklar,
    pruefen: textListe(roh.pruefen, 200, 5),
    aus_rueckmeldungen: text(roh.aus_rueckmeldungen, 900),
  }
}

/** Liest die gespeicherte Karte. Was nicht passt, wird leer, statt die Seite zu sprengen. */
export function alsWeltKarte(wert: unknown): WeltKarte | null {
  const karte = pruefeWeltKarte(wert)
  if (!karte) return null
  const roh = wert as Record<string, unknown>
  return { ...karte, gelernt: text(roh.gelernt, 3000), erstellt_am: text(roh.erstellt_am, 40) }
}

export function leeresBild(): BildStand {
  return { aktualisiert_am: null, punkte: [], gespraech: [], frage: null }
}

export function alsBildStand(zeile: { aktualisiert_am?: unknown; punkte?: unknown; gespraech?: unknown; frage?: unknown } | null): BildStand {
  if (!zeile) return leeresBild()
  const punkte: BildPunkt[] = Array.isArray(zeile.punkte)
    ? zeile.punkte.flatMap((wert) => {
        const entwurf = alsEntwurf(wert)
        if (!entwurf) return []
        const roh = wert as Record<string, unknown>
        const urteil = URTEILE.includes(roh.urteil as BildUrteil) ? (roh.urteil as BildUrteil) : 'offen'
        const punkt: BildPunkt = { ...entwurf, id: text(roh.id, 60) || neueId(), urteil, seit: text(roh.seit, 40) }
        if (REGALE.includes(roh.regal as Regal)) punkt.regal = roh.regal as Regal
        if (HERKUNFT_WERTE.includes(roh.herkunft as Herkunft)) punkt.herkunft = roh.herkunft as Herkunft
        return [punkt]
      })
    : []
  const gespraech = Array.isArray(zeile.gespraech)
    ? zeile.gespraech.flatMap((wert) => {
        const roh = (typeof wert === 'object' && wert !== null ? wert : {}) as Record<string, unknown>
        const frage = text(roh.frage, 400)
        return frage ? [{ frage, antwort: text(roh.antwort, 2000) }] : []
      })
    : []
  return {
    aktualisiert_am: typeof zeile.aktualisiert_am === 'string' ? zeile.aktualisiert_am : null,
    punkte,
    gespraech,
    frage: alsFrage(zeile.frage),
  }
}

function neueId(): string {
  return crypto.randomUUID()
}

function gleicherText(a: string, b: string): boolean {
  const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim()
  return norm(a) === norm(b)
}

/**
 * Ein neuer Entwurf ersetzt nur die Punkte, über die noch niemand entschieden hat.
 * Was die Person bestätigt, korrigiert oder verworfen hat, bleibt.
 */
export function fuegeEntwurfEin(punkte: BildPunkt[], neu: BildPunktEntwurf[], ersetzeOffene: boolean): BildPunkt[] {
  const bleiben = ersetzeOffene ? punkte.filter((punkt) => punkt.urteil !== 'offen') : punkte
  const jetzt = new Date().toISOString()
  const dazu = neu
    .filter((entwurf) => !bleiben.some((punkt) => gleicherText(punkt.text, entwurf.text)))
    .map((entwurf) => ({ ...entwurf, id: neueId(), urteil: 'offen' as const, seit: jetzt }))
  return [...bleiben, ...dazu]
}

/** Was als gesichert gilt: belegt und nicht verworfen, oder von der Person bestätigt bzw. korrigiert. */
export function giltAlsGesichert(punkt: BildPunkt): boolean {
  if (punkt.urteil === 'stimmt' || punkt.urteil === 'korrigiert') return true
  return punkt.art === 'belegt' && punkt.urteil === 'offen'
}

export function kurzeRueckmeldungen(eintraege: Rueckmeldung[]) {
  return eintraege
    .filter(zaehltAlsRueckmeldung)
    .slice(0, 15)
    .map((eintrag) => ({
      firma: eintrag.firma ?? '',
      stelle: eintrag.stelle ?? '',
      status: eintrag.status,
      notizen: (eintrag.notizen ?? '').trim().slice(0, 500),
    }))
}

// ---------- Tiefgang: Rangfolge der Wünsche ----------

/** Wünsche sind alle gesicherten Punkte außer „Können“: Das ist, was du hast, nicht was du willst. */
export function wuensche(punkte: BildPunkt[]): BildPunkt[] {
  return punkte.filter((punkt) => punkt.bereich !== 'koennen' && giltAlsGesichert(punkt))
}

/** true, sobald die Person irgendeinen Wunsch einsortiert hat. Erst dann fragt die KI gezielt nach leeren Lebensbereichen. */
export function nutztTiefgang(punkte: BildPunkt[]): boolean {
  return punkte.some((punkt) => punkt.regal || punkt.herkunft)
}

/** Lebensbereiche, zu denen noch kein Wunsch im Bild steht. */
export function armeOffen(punkte: BildPunkt[]): Arm[] {
  const belegt = new Set(wuensche(punkte).map((punkt) => punkt.arm))
  return ARME.filter((arm) => !belegt.has(arm))
}
