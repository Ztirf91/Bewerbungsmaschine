// Sprechen und Zuhören im Probegespräch: Antwort mit dem Mikrofon aufnehmen, Frage von der Browser-Stimme vorlesen lassen.
// Die Aufnahme bleibt im Arbeitsspeicher, bis sie zur Umwandlung in Text verschickt wird. Gespeichert wird sie nirgends.

import { useEffect, useRef, useState } from 'react'

/** Länger als das ist keine Antwort im Gespräch. Begrenzt zugleich Dateigröße und Kosten. */
export const AUFNAHME_MAX_SEKUNDEN = 180

const FORMATE = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']

export function kannAufnehmen(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices?.getUserMedia === 'function' &&
    typeof MediaRecorder !== 'undefined'
  )
}

export interface Aufnahme {
  blob: Blob
  sekunden: number
}

function mikrofonHinweis(fehler: unknown): string {
  const name = fehler instanceof DOMException ? fehler.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'Das Mikrofon ist für diese Seite gesperrt. Erlaube es in den Einstellungen des Browsers (Schloss-Symbol in der Adresszeile) und versuch es noch einmal.'
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'Es wurde kein Mikrofon gefunden.'
  if (name === 'NotReadableError') return 'Das Mikrofon wird gerade von einem anderen Programm benutzt.'
  return 'Die Aufnahme konnte nicht gestartet werden. Du kannst deine Antwort stattdessen tippen.'
}

/**
 * Eine Aufnahme mit dem Mikrofon. Nach AUFNAHME_MAX_SEKUNDEN endet sie von selbst.
 * starten bekommt mit, was mit der fertigen Aufnahme geschehen soll.
 */
export function useAufnahme(onFehler: (meldung: string) => void) {
  const [laeuft, setLaeuft] = useState(false)
  const [sekunden, setSekunden] = useState(0)
  const rekorder = useRef<MediaRecorder | null>(null)
  const strom = useRef<MediaStream | null>(null)
  const takt = useRef<number | null>(null)
  const verworfen = useRef(false)

  function raeumeAuf() {
    if (takt.current !== null) window.clearInterval(takt.current)
    takt.current = null
    strom.current?.getTracks().forEach((spur) => spur.stop())
    strom.current = null
    rekorder.current = null
  }

  // Beim Verlassen der Seite: Mikrofon freigeben, die halbe Aufnahme verwerfen.
  useEffect(
    () => () => {
      verworfen.current = true
      if (rekorder.current?.state === 'recording') rekorder.current.stop()
      raeumeAuf()
    },
    [],
  )

  async function starten(onFertig: (aufnahme: Aufnahme) => void) {
    if (rekorder.current) return
    let neuerStrom: MediaStream
    try {
      neuerStrom = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch (fehler) {
      onFehler(mikrofonHinweis(fehler))
      return
    }
    if (verworfen.current) {
      neuerStrom.getTracks().forEach((spur) => spur.stop())
      return
    }

    const format = FORMATE.find((eintrag) => MediaRecorder.isTypeSupported(eintrag))
    let neu: MediaRecorder
    try {
      neu = new MediaRecorder(neuerStrom, { ...(format ? { mimeType: format } : {}), audioBitsPerSecond: 32_000 })
    } catch (fehler) {
      neuerStrom.getTracks().forEach((spur) => spur.stop())
      onFehler(mikrofonHinweis(fehler))
      return
    }

    const teile: Blob[] = []
    const beginn = Date.now()
    neu.ondataavailable = (ereignis) => {
      if (ereignis.data.size > 0) teile.push(ereignis.data)
    }
    neu.onstop = () => {
      const dauer = Math.max(1, Math.round((Date.now() - beginn) / 1000))
      const typ = neu.mimeType || format || 'audio/webm'
      raeumeAuf()
      if (verworfen.current) return
      setLaeuft(false)
      onFertig({ blob: new Blob(teile, { type: typ }), sekunden: dauer })
    }
    neu.onerror = () => {
      raeumeAuf()
      setLaeuft(false)
      onFehler('Die Aufnahme ist abgebrochen. Bitte noch einmal versuchen.')
    }

    strom.current = neuerStrom
    rekorder.current = neu
    setSekunden(0)
    setLaeuft(true)
    neu.start()
    takt.current = window.setInterval(() => {
      const vergangen = Math.round((Date.now() - beginn) / 1000)
      setSekunden(vergangen)
      if (vergangen >= AUFNAHME_MAX_SEKUNDEN && neu.state === 'recording') neu.stop()
    }, 500)
  }

  function beenden() {
    if (rekorder.current?.state === 'recording') rekorder.current.stop()
  }

  return { laeuft, sekunden, starten, beenden }
}

/** Inhalt der Aufnahme als Base64 ohne den Vorspann „data:…;base64,“. */
export function alsBase64(blob: Blob): Promise<string> {
  return new Promise((erfuellt, abgelehnt) => {
    const leser = new FileReader()
    leser.onload = () => {
      const url = typeof leser.result === 'string' ? leser.result : ''
      erfuellt(url.slice(url.indexOf(',') + 1))
    }
    leser.onerror = () => abgelehnt(leser.error ?? new Error('Aufnahme nicht lesbar'))
    leser.readAsDataURL(blob)
  })
}

export function kannVorlesen(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'
}

/** Liest einen Text mit der deutschen Stimme des Geräts vor. Ein laufendes Vorlesen wird ersetzt. */
export function leseVor(text: string, onEnde?: () => void) {
  if (!kannVorlesen()) return
  window.speechSynthesis.cancel()
  const ansage = new SpeechSynthesisUtterance(text)
  ansage.lang = 'de-DE'
  const stimme = window.speechSynthesis.getVoices().find((eintrag) => eintrag.lang.toLowerCase().startsWith('de'))
  if (stimme) ansage.voice = stimme
  ansage.rate = 0.95
  if (onEnde) {
    ansage.onend = onEnde
    ansage.onerror = onEnde
  }
  window.speechSynthesis.speak(ansage)
}

export function stoppeVorlesen() {
  if (kannVorlesen()) window.speechSynthesis.cancel()
}

export function minuten(sekunden: number): string {
  return `${Math.floor(sekunden / 60)}:${String(sekunden % 60).padStart(2, '0')}`
}
