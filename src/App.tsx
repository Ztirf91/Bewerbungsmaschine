import { BrowserRouter, Route, Routes } from 'react-router'
import { AuthProvider } from './auth/AuthProvider'
import { GeschuetzteRoute } from './auth/GeschuetzteRoute'
import { Layout } from './components/Layout'
import { BewerbungPage } from './pages/BewerbungPage'
import { BriefDruckPage } from './pages/BriefDruckPage'
import { LoginPage } from './pages/LoginPage'
import { NeueBewerbungPage } from './pages/NeueBewerbungPage'
import { NichtGefundenPage } from './pages/NichtGefundenPage'
import { ProfilPage } from './pages/ProfilPage'
import { TrackerPage } from './pages/TrackerPage'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          {/* Alles hierunter nur mit Login */}
          <Route element={<GeschuetzteRoute />}>
            {/* Druckansicht ohne Navigation */}
            <Route path="/bewerbung/:id/druck" element={<BriefDruckPage />} />
            <Route element={<Layout />}>
              <Route index element={<TrackerPage />} />
              <Route path="/profil" element={<ProfilPage />} />
              <Route path="/neu" element={<NeueBewerbungPage />} />
              <Route path="/bewerbung/:id" element={<BewerbungPage />} />
              <Route path="*" element={<NichtGefundenPage />} />
            </Route>
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
