import { useParams } from 'react-router'

export function BewerbungPage() {
  const { id } = useParams()
  return (
    <section>
      <h1 className="mb-2 text-2xl font-semibold">Bewerbung</h1>
      <p className="text-gray-600">Hier erscheint bald das Anschreiben zur Bewerbung {id}.</p>
    </section>
  )
}
