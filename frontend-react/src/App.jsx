import { BrowserRouter, Routes, Route, Link } from 'react-router-dom'
import { ToastProvider } from './components/Toast'
import Landing from './pages/Landing'
import Login from './pages/Login'
import Signup from './pages/Signup'
import Dashboard from './pages/Dashboard'
import Transactions from './pages/Transactions'
import Accounts from './pages/Accounts'
import Categories from './pages/Categories'
import Budgets from './pages/Budgets'
import SavingsGoals from './pages/SavingsGoals'
import RecurringPayments from './pages/RecurringPayments'
import Alerts from './pages/Alerts'
import AiCopilot from './pages/AiCopilot'
import History from './pages/History'
import Investments from './pages/Investments'
import Reports from './pages/Reports'
import ProtectedRoute from './components/ProtectedRoute'

function NotFound() {
  const isLoggedIn = Boolean(localStorage.getItem('token'))
  return (
    <div className="min-h-screen bg-navy flex items-center justify-center px-4">
      <div className="max-w-md w-full bg-navy-light border border-gray-800 rounded-3xl p-8 text-center shadow-2xl">
        <p className="text-mint font-mono text-sm font-semibold mb-2">404</p>
        <h1 className="text-2xl font-bold text-white mb-2">Page not found</h1>
        <p className="text-sm text-gray-400 mb-6">
          The page you requested does not exist or has been moved.
        </p>
        <div className="flex items-center justify-center gap-3">
          {isLoggedIn && (
            <Link
              to="/dashboard"
              className="px-4 py-2 bg-mint hover:bg-mint-dark text-navy font-semibold text-sm rounded-xl transition-colors"
            >
              Go to Dashboard
            </Link>
          )}
          <Link
            to="/"
            className="px-4 py-2 border border-gray-700 text-gray-200 hover:bg-navy font-medium text-sm rounded-xl transition-colors"
          >
            Home
          </Link>
        </div>
      </div>
    </div>
  )
}

function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/copilot"
          element={
            <ProtectedRoute>
              <AiCopilot />
            </ProtectedRoute>
          }
        />
        <Route
          path="/transactions"
          element={
            <ProtectedRoute>
              <Transactions />
            </ProtectedRoute>
          }
        />
          <Route
            path="/accounts"
            element={
              <ProtectedRoute>
                <Accounts />
              </ProtectedRoute>
            }
          />
          <Route
            path="/categories"
            element={
              <ProtectedRoute>
                <Categories />
              </ProtectedRoute>
            }
          />
        <Route
          path="/budgets"
          element={
            <ProtectedRoute>
              <Budgets />
            </ProtectedRoute>
          }
        />
        <Route
          path="/savings-goals"
          element={
            <ProtectedRoute>
              <SavingsGoals />
            </ProtectedRoute>
          }
        />
        <Route
          path="/recurring"
          element={
            <ProtectedRoute>
              <RecurringPayments />
            </ProtectedRoute>
          }
        />
        <Route
          path="/alerts"
          element={
            <ProtectedRoute>
              <Alerts />
            </ProtectedRoute>
          }
        />
        <Route
          path="/history"
          element={
            <ProtectedRoute>
              <History />
            </ProtectedRoute>
          }
        />
        <Route
          path="/reports"
          element={
            <ProtectedRoute>
              <Reports />
            </ProtectedRoute>
          }
        />
          <Route
            path="/investments"
            element={
              <ProtectedRoute>
                <Investments />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  )
}

export default App