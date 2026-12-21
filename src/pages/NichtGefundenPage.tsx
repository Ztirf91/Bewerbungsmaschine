import { Link } from 'react-router'

export function NichtGefundenPage() {
  return (
    <section>
      <h1 className="mb-2 text-2xl font-semibold">Seite nicht gefunden</h1>
      <p className="mb-6 text-gray-600">Prüfe die Adresse oder öffne die Suche, um eine Bewerbung zu finden.</p>
      <Link to="/" className="text-petrol underline">
        Zu meinen Bewerbungen
      </Link>
    </section>
  )
}
