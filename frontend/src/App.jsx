import './App.css'
import { Link, Routes, Route } from "react-router-dom";
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Home from "./pages/Home.jsx";
import Login from "./pages/Login.jsx";
import Signup from './pages/Signup.jsx';
import WaitingPage from './pages/WaitingRoom.jsx';
import Dashboard from './pages/Dashboard.jsx';

// Admin pages
import AdminValidation from './pages/AdminValidation.jsx';
import AdminLayout from './components/AdminLayout.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import AdminScraper from './AdminScraper.jsx';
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
        {/* Ici, on protège le Dashboard */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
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
