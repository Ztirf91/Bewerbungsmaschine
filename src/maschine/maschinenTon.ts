// Ton der gemalten Maschine, nur solange ein Anschreiben entsteht.
// Erzeugt im Browser (Web Audio), ohne Ton-Datei und ohne weitere Bibliothek.
// Der Klick auf „Erstellen“ zählt als Nutzer-Geste, sonst blockiert der Browser den Ton.

const SPEICHER = 'bewerbungsmaschine-ton'

let kontext: AudioContext | null = null
let aktiv = false
let stoppen: (() => void) | null = null
let tickTimer = 0
let blattTimer = 0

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
  if (!an) stoppeMaschinenTon()
}

function rauschen(ctx: AudioContext, sekunden: number): AudioBuffer {
  const puffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * sekunden), ctx.sampleRate)
  const daten = puffer.getChannelData(0)
  for (let i = 0; i < daten.length; i++) daten[i] = Math.random() * 2 - 1
  return puffer
}

/** Leises Motorbrummen, ein Zahnradschlag und ab und zu ein Blatt im Ausgabeschlitz. */
export function starteMaschinenTon() {
  if (!maschinenTonAn() || aktiv) return
  const Audio = window.AudioContext
  if (!Audio) return
  kontext ??= new Audio()
  void kontext.resume()
  const ctx = kontext
  aktiv = true

  const ausgang = ctx.createGain()
  ausgang.gain.setValueAtTime(0.0001, ctx.currentTime)
  ausgang.gain.exponentialRampToValueAtTime(0.55, ctx.currentTime + 0.6)
  ausgang.connect(ctx.destination)

  const tiefpass = ctx.createBiquadFilter()
  tiefpass.type = 'lowpass'
  tiefpass.frequency.value = 140
  const brummLaut = ctx.createGain()
  brummLaut.gain.value = 0.22
  tiefpass.connect(brummLaut)
  brummLaut.connect(ausgang)

  const atem = ctx.createOscillator()
  atem.frequency.value = 0.2
  const atemTief = ctx.createGain()
  atemTief.gain.value = 18
  atem.connect(atemTief)
  atemTief.connect(tiefpass.frequency)
  atem.start()

  const brumm = (hz: number) => {
    const ton = ctx.createOscillator()
    const leise = ctx.createGain()
    ton.type = 'sine'
    ton.frequency.value = hz
    leise.gain.value = 0.45
    ton.connect(leise)
    leise.connect(tiefpass)
    ton.start()
    return ton
  }
  const brummA = brumm(52)
  const brummB = brumm(55)

  const klopfen = (start: number) => {
    const ton = ctx.createOscillator()
    ton.type = 'sine'
    ton.frequency.setValueAtTime(96, start)
    ton.frequency.exponentialRampToValueAtTime(48, start + 0.08)
    const huell = ctx.createGain()
    huell.gain.setValueAtTime(0.0001, start)
    huell.gain.exponentialRampToValueAtTime(0.16, start + 0.01)
    huell.gain.exponentialRampToValueAtTime(0.0001, start + 0.12)
    ton.connect(huell)
    huell.connect(ausgang)
    ton.start(start)
    ton.stop(start + 0.14)

    const quelle = ctx.createBufferSource()
    quelle.buffer = rauschen(ctx, 0.06)
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 420
    const klick = ctx.createGain()
    klick.gain.setValueAtTime(0.0001, start)
    klick.gain.exponentialRampToValueAtTime(0.05, start + 0.004)
    klick.gain.exponentialRampToValueAtTime(0.0001, start + 0.04)
    quelle.connect(filter)
    filter.connect(klick)
    klick.connect(ausgang)
    quelle.start(start)
    quelle.stop(start + 0.06)
  }

  const zahnrad = () => {
    if (!aktiv || !kontext) return
    klopfen(kontext.currentTime)
    tickTimer = window.setTimeout(zahnrad, 680 + Math.random() * 420)
  }

  const blatt = () => {
    if (!aktiv || !kontext) return
    const start = kontext.currentTime
    const quelle = kontext.createBufferSource()
    quelle.buffer = rauschen(kontext, 0.4)
    const filter = kontext.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(350, start)
    filter.frequency.linearRampToValueAtTime(1400, start + 0.3)
    const huell = kontext.createGain()
    huell.gain.setValueAtTime(0.0001, start)
    huell.gain.exponentialRampToValueAtTime(0.06, start + 0.06)
    huell.gain.exponentialRampToValueAtTime(0.0001, start + 0.36)
    quelle.connect(filter)
    filter.connect(huell)
    huell.connect(ausgang)
    quelle.start(start)
    quelle.stop(start + 0.4)
    blattTimer = window.setTimeout(blatt, 3400 + Math.random() * 2000)
  }

  zahnrad()
  blattTimer = window.setTimeout(blatt, 1800)

  stoppen = () => {
    const jetzt = ctx.currentTime
    ausgang.gain.cancelScheduledValues(jetzt)
    ausgang.gain.setValueAtTime(Math.max(ausgang.gain.value, 0.0001), jetzt)
    ausgang.gain.exponentialRampToValueAtTime(0.0001, jetzt + 0.45)
    window.setTimeout(() => {
      brummA.stop()
      brummB.stop()
      atem.stop()
      ausgang.disconnect()
    }, 500)
  }
}

export function stoppeMaschinenTon() {
  aktiv = false
  window.clearTimeout(tickTimer)
  window.clearTimeout(blattTimer)
  stoppen?.()
  stoppen = null
}
