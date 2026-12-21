import { staerkeSchluessel } from '../../lib/staerke'

const STAERKE = {
  direkt: { name: 'belegt', farbe: 'bg-green-100 text-green-900' },
  uebertragbar: { name: 'übertragbar', farbe: 'bg-amber-100 text-amber-900' },
  schwach: { name: 'schwach', farbe: 'bg-red-100 text-red-900' },
}

/** Kleines Etikett: Wie gut ist eine Anforderung belegt? */
export function StaerkeMarke({ staerke }: { staerke: string }) {
  const s = STAERKE[staerkeSchluessel(staerke)]
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${s.farbe}`}>{s.name}</span>
}
