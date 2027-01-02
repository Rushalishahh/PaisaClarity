import { Link, useLocation, useNavigate } from 'react-router-dom'
import BrandMark from '../components/BrandMark'
import AuthForm from '../components/auth/AuthForm'
import { getPostAuthDestination, getSafeReturnPath } from '../components/auth/authHelpers'

function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const nextParam = new URLSearchParams(location.search).get('next')
  const effectiveState = location.state?.from ? location.state : nextParam ? { from: nextParam } : null
  const returnPath = getSafeReturnPath(effectiveState)

  function handleSuccess() {
    navigate(getPostAuthDestination(effectiveState), { replace: true })
  }

  return (
    <div className="min-h-screen bg-[#F8F7F3] text-[#172B26] flex flex-col">
      <div className="max-w-[1320px] w-full mx-auto flex-1 flex">
        <div className="hidden lg:block w-12 shrink-0 landing-hatch-rail border-r border-[#DBD5C9]/80" />
        <div className="flex-1 flex flex-col justify-center items-center px-5 py-12">
          <div className="w-full max-w-md">
            <div className="flex items-center justify-between mb-6">
              <Link
                to="/"
                className="text-sm font-medium text-[#5F7A6D] hover:text-[#103B2B] transition-colors"
              >
                ← Back to home
              </Link>
              <BrandMark />
            </div>

            <div className="bg-white border border-[#DBD5C9] rounded-3xl p-7 sm:p-9 shadow-sm">
              <div className="mb-6">
                <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#F8F7F3] border border-[#DBD5C9] text-[11px] font-medium tracking-wider uppercase text-[#5F7A6D]">
                  Member Access
                </span>
                <h1 className="font-serif text-3xl font-medium tracking-tight text-[#103B2B] mt-3">
                  Welcome back
                </h1>
                <p className="mt-1.5 text-sm text-[#667085]">
                  {returnPath
                    ? 'Sign in to continue to your requested workspace page.'
                    : 'Sign in to access your financial overview.'}
                </p>
              </div>

              <AuthForm
                mode="login"
                autoFocusEmail
                onSuccess={handleSuccess}
                switchLinkTo="/signup"
                switchLinkState={location.state}
              />
            </div>
          </div>
        </div>
        <div className="hidden lg:block w-12 shrink-0 landing-hatch-rail border-l border-[#DBD5C9]/80" />
      </div>
    </div>
  )
}

export default Login
