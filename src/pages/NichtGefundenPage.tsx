import { Link } from 'react-router'

export function NichtGefundenPage() {
  return (
    <section>
      <h1 className="mb-2 text-2xl font-semibold">Seite nicht gefunden</h1>
      <p className="mb-6 max-w-prose leading-relaxed text-gray-600">
        Unter dieser Adresse liegt nichts. Vielleicht wurde die Bewerbung gelöscht oder der Link ist unvollständig.
        Mit Strg + K findest du jede Bewerbung über die Suche.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link to="/" className="inline-flex min-h-11 items-center rounded-md bg-petrol px-4 py-2 font-medium text-white hover:bg-petrol-dunkel">
          Zu meinen Bewerbungen
        </Link>
        <Link to="/neu" className="inline-flex min-h-11 items-center rounded-md border border-petrol px-4 py-2 font-medium text-petrol hover:bg-petrol-hell">
          Neue Bewerbung
        </Link>
      </div>
    </section>
  )
}
