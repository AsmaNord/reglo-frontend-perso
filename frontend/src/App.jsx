import './App.css'
import { Link, Routes, Route } from "react-router-dom";
import ProtectedRoute from './components/ProtectedRoute.jsx';
import ManagerLayout from './components/ManagerLayout.jsx';
import Home from "./pages/Home.jsx";
import Login from "./pages/Login.jsx";
import Signup from './pages/Signup.jsx';
import WaitingPage from './pages/WaitingRoom.jsx';
import Dashboard from './pages/Dashboard.jsx';
import ManagerTeam from './pages/ManagerTeam.jsx'
import RegulationList from './pages/manager/RegulationList.jsx';
import RegulationDetail from './pages/manager/RegulationDetail.jsx';
import TaskManager from './pages/manager/workflow/TaskManager.jsx';
import SetupPassword from './pages/SetupPassword.jsx';
import TeamPerformance from './pages/manager/TeamPerformance.jsx';
import ManagerSettings from './pages/manager/ManagerSettings.jsx';
import ForgotPassword from './pages/ForgotPasswrod.jsx';
import ResetPasswordConfirm from './pages/ResetPasswordConfirm.jsx';
import AcceptInvitation from './pages/AcceptInvitation.jsx';

// Admin pages
import AdminValidation from './pages/AdminValidation.jsx';
import AdminLayout from './components/AdminLayout.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import AdminScraper from './pages/AdminScraper.jsx';
import AdminCompanies from './pages/AdminCompanies.jsx';
import AdminUsers from './pages/AdminUsers.jsx';


function App() {

  return (
    <>

      <Routes>

        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/waiting" element={<WaitingPage />} />

        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/password-reset-confirm/:uidb64/:token" element={<ResetPasswordConfirm />} />
        <Route path="/accept-invitation/:token" element={<AcceptInvitation />} />
        
        {/* Ici, on protège le Dashboard */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <ManagerLayout>
                <Dashboard />
              </ManagerLayout>
            </ProtectedRoute>
          }>
        </Route>
        <Route
          path="/manager/team"
          element={
            <ProtectedRoute>
              <ManagerLayout>
                <ManagerTeam />
              </ManagerLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/manager/regulations"
          element={
            <ProtectedRoute>
              <ManagerLayout>
                <RegulationList />
              </ManagerLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/manager/regulations/:id"
          element={
            <ProtectedRoute>
              <ManagerLayout>
                <RegulationDetail />
              </ManagerLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/manager/tasks"
          element={
            <ProtectedRoute>
              <ManagerLayout>
                <TaskManager />
              </ManagerLayout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/manager/performance"
          element={
            <ProtectedRoute>
              <ManagerLayout>
                <TeamPerformance />
              </ManagerLayout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/manager/settings"
          element={
            <ProtectedRoute>
              <ManagerLayout>
                <ManagerSettings />
              </ManagerLayout>
            </ProtectedRoute>
          }
        />

        <Route path="/setup-password" element={<SetupPassword />}

        />

        <Route
          path="/admin/validation"
          element={
            <ProtectedRoute>
              <AdminLayout>
                <AdminValidation />
              </AdminLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/dashboard"
          element={
            <ProtectedRoute>
              <AdminLayout>
                <AdminDashboard />
              </AdminLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/scraper"
          element={
            <ProtectedRoute>
              <AdminLayout>
                <AdminScraper />
              </AdminLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/companies"
          element={
            <ProtectedRoute>
              <AdminLayout>
                <AdminCompanies />
              </AdminLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/users"
          element={
            <ProtectedRoute>
              <AdminLayout>
                <AdminUsers />
              </AdminLayout>
            </ProtectedRoute>
          }
        />

      </Routes>
    </>
  )
}

export default App
