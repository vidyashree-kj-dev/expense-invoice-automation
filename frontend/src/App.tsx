
import { Routes, Route, Navigate } from 'react-router-dom'

import AppLayout from './components/layout/AppLayout'
import ProtectedRoute from './components/ProtectedRoute'

import Dashboard from './pages/Dashboard'
import Invoices from './pages/Invoices'
import Expenses from './pages/Expenses'
import Customers from './pages/Customers'
import Reports from './pages/Reports'
import SettingsPage from './pages/Settings'

import Login from './pages/Login'
import Register from './pages/Register'
import Account from './pages/Account'

function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route element={<ProtectedRoute />}>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />

        <Route
          path="/dashboard"
          element={<AppLayout><Dashboard /></AppLayout>}
        />

        <Route
          path="/invoices"
          element={<AppLayout><Invoices /></AppLayout>}
        />

        <Route
          path="/expenses"
          element={<AppLayout><Expenses /></AppLayout>}
        />

        <Route
          path="/customers"
          element={<AppLayout><Customers /></AppLayout>}
        />

        <Route
          path="/reports"
          element={<AppLayout><Reports /></AppLayout>}
        />

        <Route
          path="/settings"
          element={<AppLayout><SettingsPage /></AppLayout>}
        />

        <Route
          path="/account"
          element={<AppLayout><Account /></AppLayout>}
        />
      </Route>
    </Routes>
  )
}

export default App
