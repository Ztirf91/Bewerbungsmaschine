import { Link } from 'react-router'

export function Marke() {
  return (
    <Link to="/" className="marke">
      <img src="/favicon.svg" width="36" height="36" alt="" />
      <span>Die Bewerbungsmaschine</span>
    </Link>
  )
}
