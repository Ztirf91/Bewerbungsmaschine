import { Link } from 'react-router'

export function NichtGefundenPage() {
  return (
    <section>
      <h1 className="mb-2 text-2xl font-semibold">Seite nicht gefunden</h1>
      <Link to="/" className="text-blue-900 underline">
        Zur Übersicht
      </Link>
    </section>
  )
}
