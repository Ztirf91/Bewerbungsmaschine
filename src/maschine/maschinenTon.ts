// Ton der gemalten Maschine, nur solange die KI schreibt. Klangbild „Röhrenradio“: eine vertraute alte Maschine
// mit einem Zeichen von Zukunft. Warmes Röhrenbrummen und Relaisklicken als Grundlage, darüber ab und zu ein
// schwebender Ton wie von einem Theremin. Beim Start läuft sie an, am Ende kommen ein Blatt und eine alte Klingel.
// Erzeugt im Browser (Web Audio), ohne Ton-Datei und ohne weitere Bibliothek.
// Der Klick auf „Erstellen“ zählt als Nutzer-Geste, sonst blockiert der Browser den Ton.

const SPEICHER = 'bewerbungsmaschine-ton'

let kontext: AudioContext | null = null
let aktiv = false
let stoppen: ((mitSignal: boolean) => void) | null = null
let uhren: number[] = []

/** Schalter nur, wenn der Browser Ton kann. Bewegung und Ton sind getrennt. */
export function maschinenTonSchalter(): boolean {
  return typeof window.AudioContext === 'function'
}

/** Ob der Ton beim nächsten Anschreiben laufen soll. Standard: an. */
export function maschinenTonAn(): boolean {
  if (!maschinenTonSchalter()) return false
  return localStorage.getItem(SPEICHER) !== 'aus'
}

export function setzeMaschinenTon(an: boolean) {
  localStorage.setItem(SPEICHER, an ? 'an' : 'aus')
  if (!an) stoppeMaschinenTon(false)
}

function rauschen(ctx: AudioContext, sekunden: number): AudioBuffer {
  const puffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * sekunden), ctx.sampleRate)
  const daten = puffer.getChannelData(0)
  for (let i = 0; i < daten.length; i++) daten[i] = Math.random() * 2 - 1
  return puffer
}

/** Rauschen durch einen Filter mit kurzer Hüllkurve: Klicken, Blatt. bis: Filter wandert dorthin. */
function stoss(ctx: AudioContext, ziel: AudioNode, t: number, frequenz: number, guete: number, laut: number, an: number, ab: number, bis?: number) {
  const quelle = ctx.createBufferSource()
  quelle.buffer = rauschen(ctx, an + ab + 0.05)
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.setValueAtTime(frequenz, t)
  if (bis) filter.frequency.linearRampToValueAtTime(bis, t + an + ab)
  filter.Q.value = guete
  const huell = ctx.createGain()
  huell.gain.setValueAtTime(0.0001, t)
  huell.gain.exponentialRampToValueAtTime(laut, t + an)
  huell.gain.exponentialRampToValueAtTime(0.0001, t + an + ab)
  quelle.connect(filter)
  filter.connect(huell)
  huell.connect(ziel)
  quelle.start(t)
  quelle.stop(t + an + ab + 0.05)
}

interface TonArt {
  /** Sekunden bis zur vollen Lautstärke */
  an?: number
  form?: OscillatorType
  /** Die Tonhöhe gleitet bis zum Ende dorthin. */
  bis?: number
  /** Leichtes Beben der Tonhöhe, wie bei einem Theremin */
  beben?: boolean
}

function ton(ctx: AudioContext, ziel: AudioNode, t: number, frequenz: number, dauer: number, laut: number, art: TonArt = {}) {
  const schwinger = ctx.createOscillator()
  schwinger.type = art.form ?? 'sine'
  schwinger.frequency.setValueAtTime(frequenz, t)
  if (art.bis) schwinger.frequency.exponentialRampToValueAtTime(art.bis, t + dauer)
  if (art.beben) {
    const beben = ctx.createOscillator()
    beben.frequency.value = 5.5
    const hub = ctx.createGain()
    hub.gain.value = frequenz * 0.012
    beben.connect(hub)
    hub.connect(schwinger.frequency)
    beben.start(t)
    beben.stop(t + dauer + 0.05)
  }
  const huell = ctx.createGain()
  huell.gain.setValueAtTime(0.0001, t)
  huell.gain.exponentialRampToValueAtTime(laut, t + (art.an ?? 0.008))
  huell.gain.exponentialRampToValueAtTime(0.0001, t + dauer)
  schwinger.connect(huell)
  huell.connect(ziel)
  schwinger.start(t)
  schwinger.stop(t + dauer + 0.05)
}

/** Glockenton: Grundton mit zwei schnell verklingenden Obertönen. */
function glocke(ctx: AudioContext, ziel: AudioNode, t: number, frequenz: number, dauer: number, laut: number) {
  ton(ctx, ziel, t, frequenz, dauer, laut)
  ton(ctx, ziel, t, frequenz * 2.76, dauer * 0.3, laut * 0.22)
  ton(ctx, ziel, t, frequenz * 5.4, dauer * 0.12, laut * 0.08)
}

/** Ein Relais schaltet: dumpfer Schlag mit kurzem Klick. */
function klack(ctx: AudioContext, ziel: AudioNode, t: number, laut: number) {
  ton(ctx, ziel, t, 140, 0.07, laut, { an: 0.004, bis: 70 })
  stoss(ctx, ziel, t, 900, 2, laut * 0.6, 0.002, 0.03)
}

/** Töne, auf denen der schwebende Ton ansetzt (g, a, c, d). Er gleitet von dort einen Ganzton hinauf oder hinunter. */
const SCHWEBETOENE = [392, 440, 523.25, 587.33]

/** Die Maschine läuft an und arbeitet, bis stoppeMaschinenTon sie anhält. */
export function starteMaschinenTon() {
  if (!maschinenTonAn() || aktiv) return
  const Audio = window.AudioContext
  if (!Audio) return
  kontext ??= new Audio()
  void kontext.resume()
  const ctx = kontext
  aktiv = true

  const ausgang = ctx.createGain()
  ausgang.gain.value = 0.9
  ausgang.connect(ctx.destination)

  // Anlaufen: ein Relais, dann dreht der Motor hoch.
  const beginn = ctx.currentTime
  klack(ctx, ausgang, beginn, 0.09)
  ton(ctx, ausgang, beginn + 0.05, 70, 0.9, 0.05, { an: 0.3, form: 'sawtooth', bis: 210 })

  // Röhrenbrummen: drei weiche Töne über dem Netzbrummen, tiefgefiltert, die Lautstärke atmet langsam.
  // Bewusst ab 120 Hz: Tieferes drückt auf Kopfhörern und fehlt auf Laptop-Lautsprechern.
  const tiefpass = ctx.createBiquadFilter()
  tiefpass.type = 'lowpass'
  tiefpass.frequency.value = 420
  const brummLaut = ctx.createGain()
  brummLaut.gain.setValueAtTime(0.0001, beginn + 0.7)
  brummLaut.gain.exponentialRampToValueAtTime(0.05, beginn + 1.6)
  tiefpass.connect(brummLaut)
  brummLaut.connect(ausgang)
  const atem = ctx.createOscillator()
  atem.frequency.value = 0.2
  const atemHub = ctx.createGain()
  atemHub.gain.value = 0.015
  atem.connect(atemHub)
  atemHub.connect(brummLaut.gain)
  atem.start()
  const roehren = [120, 180, 240].map((hz) => {
    const schwinger = ctx.createOscillator()
    schwinger.type = 'triangle'
    schwinger.frequency.value = hz
    schwinger.connect(tiefpass)
    schwinger.start()
    return schwinger
  })

  const spaeter = (aufgabe: () => void, ms: number) => {
    uhren.push(window.setTimeout(aufgabe, ms))
  }

  const relais = () => {
    if (!aktiv) return
    klack(ctx, ausgang, ctx.currentTime, 0.06)
    spaeter(relais, 700 + Math.random() * 800)
  }

  // Das Zeichen von Zukunft: ein leiser Ton, der langsam einsetzt, bebt und einen Ganzton gleitet.
  const schweben = () => {
    if (!aktiv) return
    const frequenz = SCHWEBETOENE[Math.floor(Math.random() * SCHWEBETOENE.length)]
    ton(ctx, ausgang, ctx.currentTime, frequenz, 2.6, 0.035, { an: 0.6, bis: frequenz * (Math.random() < 0.5 ? 1.122 : 0.891), beben: true })
    spaeter(schweben, 2600 + Math.random() * 1200)
  }

  spaeter(relais, 900)
  spaeter(schweben, 1800)

  stoppen = (mitSignal) => {
    const jetzt = ctx.currentTime
    brummLaut.gain.cancelScheduledValues(jetzt)
    brummLaut.gain.setValueAtTime(Math.max(brummLaut.gain.value, 0.0001), jetzt)
    brummLaut.gain.exponentialRampToValueAtTime(0.0001, jetzt + 0.5)
    // Schlusssignal: ein Blatt gleitet heraus, die alte Klingel schlägt an, ein warmer Zweiklang klingt aus.
    let ende = 0.6
    if (mitSignal) {
      const start = jetzt + 0.5
      stoss(ctx, ausgang, start, 400, 1, 0.08, 0.08, 0.4, 1800)
      for (let i = 0; i < 9; i++) glocke(ctx, ausgang, start + 0.5 + i * 0.055, 1568, 0.35, 0.035)
      ton(ctx, ausgang, start + 1.1, 392, 1.8, 0.06, { an: 0.2 })
      ton(ctx, ausgang, start + 1.1, 587.33, 1.8, 0.04, { an: 0.2 })
      ende = 3.6
    } else {
      ausgang.gain.setValueAtTime(0.9, jetzt)
      ausgang.gain.exponentialRampToValueAtTime(0.0001, jetzt + 0.45)
    }
    window.setTimeout(() => {
      roehren.forEach((schwinger) => schwinger.stop())
      atem.stop()
      ausgang.disconnect()
    }, ende * 1000)
  }
}

/**
 * Hält die Maschine an. mitSignal: Blatt und Klingel zum Schluss. Sie sagen nur, dass die Maschine steht,
 * nicht, ob es geklappt hat; das zeigt die Seite. Ohne Signal, wenn der Ton gerade ausgeschaltet wurde.
 */
export function stoppeMaschinenTon(mitSignal = true) {
  const lief = aktiv
  aktiv = false
  uhren.forEach((uhr) => window.clearTimeout(uhr))
  uhren = []
  if (lief) stoppen?.(mitSignal)
  stoppen = null
}
