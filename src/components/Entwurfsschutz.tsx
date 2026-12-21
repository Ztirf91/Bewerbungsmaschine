import { useEffect } from 'react'
import { useBlocker } from 'react-router'
import { Dialog } from './Dialog'

export function Entwurfsschutz({ aktiv }: { aktiv: boolean }) {
  const wechsel = useBlocker(({ currentLocation, nextLocation }) =>
    aktiv && currentLocation.pathname !== nextLocation.pathname,
  )

  useEffect(() => {
    if (!aktiv) return
    const warnen = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warnen)
    return () => window.removeEventListener('beforeunload', warnen)
  }, [aktiv])

  if (wechsel.state !== 'blocked') return null
  return (
    <Dialog titel="Seite verlassen?" schliessen={wechsel.reset}>
      <div className="p-5">
        <p>{aktiv ? 'Beim Verlassen gehen deine ungespeicherten Änderungen verloren.' : 'Deine Änderungen sind inzwischen gespeichert.'}</p>
        <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" className="hauptaktion" onClick={wechsel.reset}>Hier bleiben</button>
        <button type="button" className="px-3 py-2" onClick={wechsel.proceed}>
            {aktiv ? 'Änderungen verwerfen und gehen' : 'Seite verlassen'}
          </button>
        </div>
      </div>
    </Dialog>
  )
}
