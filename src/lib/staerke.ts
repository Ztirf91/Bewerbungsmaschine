/** Die KI schreibt die Stärke eines Belegs mal mit, mal ohne Umlaut. Hier wird daraus ein fester Schlüssel. */
export function staerkeSchluessel(staerke: string): 'direkt' | 'uebertragbar' | 'schwach' {
  const s = staerke.toLowerCase()
  if (s.startsWith('direkt')) return 'direkt'
  if (s.startsWith('übertrag') || s.startsWith('uebertrag')) return 'uebertragbar'
  return 'schwach'
}
