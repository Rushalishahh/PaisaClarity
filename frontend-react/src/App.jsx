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
import BrandMark from './components/BrandMark'
import ErrorBoundary from './components/ErrorBoundary'
import ProtectedRoute from './components/ProtectedRoute'

function NotFound() {
  const isLoggedIn = Boolean(localStorage.getItem('token'))
  return (
    <div className="min-h-screen bg-[#F6F8FA] flex items-center justify-center px-4">
      <div className="max-w-md w-full bg-white border border-[#E4E7EC] rounded-2xl p-8 text-center shadow-sm">
        <div className="flex justify-center mb-5">
          <BrandMark size="sm" />
        </div>
        <p className="text-[#047857] font-mono text-xs font-semibold tracking-wider uppercase mb-2">
          404
        </p>
        <h1 className="text-2xl font-semibold text-[#172B26] tracking-tight mb-2">
          Page not found
        </h1>
        <p className="text-sm text-[#667085] mb-6">
          The page you requested does not exist or has been moved.
        </p>
        <div className="flex items-center justify-center gap-3">
          {isLoggedIn && (
            <Link
              to="/dashboard"
              className="px-4 py-2.5 bg-[#047857] hover:bg-[#064E3B] text-white font-semibold text-sm rounded-lg transition-colors"
            >
              Go to Dashboard
            </Link>
          )}
          <Link
            to="/"
            className="px-4 py-2.5 border border-[#E4E7EC] bg-white text-[#172B26] hover:bg-[#F6F8FA] font-medium text-sm rounded-lg transition-colors"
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
    <ErrorBoundary>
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
    </ErrorBoundary>
  )
}

export default App