import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { FiMessageCircle, FiCalendar, FiEdit3, FiImage } from 'react-icons/fi'
import CreateAccount from './pages/CreateAccount'
import Login from './pages/Login'
import Chat from './pages/Chat'
import Invite from './pages/Invite'
import VerifyOtp from './pages/VerifyOtp'
import Profile from './pages/Profile'
import Connect from './pages/Connect'
import Settings from './pages/Settings'
import Dates from './pages/Dates'
import Notes from './pages/Notes'
import AppLayout from './components/AppLayout'
import ComingSoon from './components/ComingSoon'
import Gate from './components/Gate'

// Already login pannirundha, signup / login page kaattaama app-kulla anuppum
function PublicOnly({ children }) {
  return localStorage.getItem('cc_token') ? (
    <Navigate to="/app/profile" replace />
  ) : (
    children
  )
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<PublicOnly><CreateAccount /></PublicOnly>} />
        <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />
        <Route path="/invite/:token" element={<Invite />} />
        <Route path="/verify-otp" element={<VerifyOtp />} />
        <Route path="/chat" element={<Chat />} />

        {/* Bottom navigation tabs */}
        <Route path="/app" element={<AppLayout />}>
          <Route index element={<Navigate to="profile" replace />} />
          <Route path="profile" element={<Profile />} />
          <Route path="connect" element={<Connect />} />
          <Route path="settings" element={<Settings />} />

          {/* Connect aana apram mattum thirakkum */}
          <Route
            path="chat"
            element={<Gate name="Chat" Icon={FiMessageCircle} redirectTo="/chat" />}
          />
          <Route
            path="dates"
            element={
              <Gate name="Dates" Icon={FiCalendar}>
                <Dates />
              </Gate>
            }
          />
          <Route
            path="notes"
            element={
              <Gate name="Notes" Icon={FiEdit3}>
                <Notes />
              </Gate>
            }
          />
          <Route
            path="memories"
            element={
              <Gate name="Memories" Icon={FiImage}>
                <ComingSoon
                  title="Memories"
                  subtitle="Your photo album"
                  Icon={FiImage}
                  text="Photos and videos you keep together will be here."
                />
              </Gate>
            }
          />
        </Route>

        {/* Pazhaya link-ku */}
        <Route path="/connect" element={<Navigate to="/app/connect" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App