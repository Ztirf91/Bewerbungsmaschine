import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AuthProvider } from './auth/AuthProvider'
import { GeschuetzteRoute } from './auth/GeschuetzteRoute'
import { Layout } from './components/Layout'
import { BewerbungLebenslaufDruckPage } from './pages/BewerbungLebenslaufDruckPage'
import { BewerbungPage } from './pages/BewerbungPage'
import { BriefDruckPage } from './pages/BriefDruckPage'
import { CoachPage } from './pages/CoachPage'
import { GespraechPage } from './pages/GespraechPage'
import { LebenslaufDruckPage } from './pages/LebenslaufDruckPage'
import { FreigabePage } from './pages/FreigabePage'
import { LoginPage } from './pages/LoginPage'
import { PasswortNeuPage } from './pages/PasswortNeuPage'
import { NeueBewerbungPage } from './pages/NeueBewerbungPage'
import { NichtGefundenPage } from './pages/NichtGefundenPage'
import { NutzungPage } from './pages/NutzungPage'
import { ProfilPage } from './pages/ProfilPage'
import { StellensuchePage } from './pages/StellensuchePage'
import { TrackerPage } from './pages/TrackerPage'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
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
              <Route path="/bewerbung/:id" element={<BewerbungPage />} />
              <Route path="/nutzung" element={<NutzungPage />} />
              <Route path="*" element={<NichtGefundenPage />} />
            </Route>
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
