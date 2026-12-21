import { lazy, Suspense } from 'react'
import { createBrowserRouter, createRoutesFromElements, Navigate, Route, RouterProvider, useParams } from 'react-router'
import { AuthProvider } from './auth/AuthProvider'
import { GeschuetzteRoute } from './auth/GeschuetzteRoute'
import { Layout } from './components/Layout'

const BewerbungLebenslaufDruckPage = lazy(() => import('./pages/BewerbungLebenslaufDruckPage').then(m => ({ default: m.BewerbungLebenslaufDruckPage })))
const BewerbungPage = lazy(() => import('./pages/BewerbungPage').then(m => ({ default: m.BewerbungPage })))
const BriefDruckPage = lazy(() => import('./pages/BriefDruckPage').then(m => ({ default: m.BriefDruckPage })))
const CoachPage = lazy(() => import('./pages/CoachPage').then(m => ({ default: m.CoachPage })))
const GespraechPage = lazy(() => import('./pages/GespraechPage').then(m => ({ default: m.GespraechPage })))
const LebenslaufDruckPage = lazy(() => import('./pages/LebenslaufDruckPage').then(m => ({ default: m.LebenslaufDruckPage })))
const FreigabePage = lazy(() => import('./pages/FreigabePage').then(m => ({ default: m.FreigabePage })))
const LoginPage = lazy(() => import('./pages/LoginPage').then(m => ({ default: m.LoginPage })))
const PasswortNeuPage = lazy(() => import('./pages/PasswortNeuPage').then(m => ({ default: m.PasswortNeuPage })))
const NeueBewerbungPage = lazy(() => import('./pages/NeueBewerbungPage').then(m => ({ default: m.NeueBewerbungPage })))
const NichtGefundenPage = lazy(() => import('./pages/NichtGefundenPage').then(m => ({ default: m.NichtGefundenPage })))
const NutzungPage = lazy(() => import('./pages/NutzungPage').then(m => ({ default: m.NutzungPage })))
const ProfilPage = lazy(() => import('./pages/ProfilPage').then(m => ({ default: m.ProfilPage })))
const StellensuchePage = lazy(() => import('./pages/StellensuchePage').then(m => ({ default: m.StellensuchePage })))
const TrackerPage = lazy(() => import('./pages/TrackerPage').then(m => ({ default: m.TrackerPage })))

function BewerbungMitId() {
  const { id } = useParams()
  return <BewerbungPage key={id} />
}

const router = createBrowserRouter(createRoutesFromElements(
  <>
    <Route path="/login" element={<LoginPage />} />
    <Route path="/passwort-neu" element={<PasswortNeuPage />} />
    {/* Ziel der Links aus der Freigabe-Mail. Ohne Login: Der Link selbst ist der Nachweis. */}
    <Route path="/freigabe" element={<FreigabePage />} />

    {/* Alles hierunter nur mit Login */}
    <Route element={<GeschuetzteRoute />}>
      {/* Druckansicht ohne Navigation */}
      <Route path="/bewerbung/:id/druck" element={<BriefDruckPage />} />
      <Route path="/bewerbung/:id/lebenslauf" element={<BewerbungLebenslaufDruckPage />} />
      <Route path="/lebenslauf/druck" element={<LebenslaufDruckPage />} />
      <Route element={<Layout />}>
        <Route index element={<TrackerPage />} />
        <Route path="/gespraech" element={<GespraechPage />} />
        <Route path="/coach" element={<CoachPage />} />
        <Route path="/stellensuche" element={<StellensuchePage />} />
        <Route path="/lebenslauf" element={<ProfilPage />} />
        <Route path="/profil" element={<Navigate to="/lebenslauf" replace />} />
        <Route path="/neu" element={<NeueBewerbungPage />} />
        <Route path="/bewerbung/:id" element={<BewerbungMitId />} />
        <Route path="/nutzung" element={<NutzungPage />} />
        <Route path="*" element={<NichtGefundenPage />} />
      </Route>
    </Route>
  </>,
))

export default function App() {
  return (
    <AuthProvider>
      <Suspense fallback={<p role="status" className="werkstatt p-6">Seite wird geladen …</p>}>
        <RouterProvider router={router} />
      </Suspense>
    </AuthProvider>
  )
}
