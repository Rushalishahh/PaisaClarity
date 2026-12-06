import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api'
import { validateAuthFields } from './authHelpers'

function EyeOpenIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

function EyeClosedIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M3 3l18 18M10.58 10.58a3 3 0 004.24 4.24M9.88 5.09A10.94 10.94 0 0112 5c6.5 0 10 7 10 7a18.5 18.5 0 01-2.64 3.74M6.61 6.61A18.25 18.25 0 002 12s3.5 7 10 7a10.7 10.7 0 004.39-.93"
      />
    </svg>
  )
}

export default function AuthForm({
  mode = 'login',
  onSuccess,
  onSwitchMode,
  switchLinkTo,
  switchLinkState,
  autoFocusEmail = false,
}) {
  const isSignup = mode === 'signup'
  const prefix = isSignup ? 'signup' : 'login'

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})
  const [apiError, setApiError] = useState('')
  const [loading, setLoading] = useState(false)

  function clearFieldError(name) {
    if (fieldErrors[name]) {
      setFieldErrors((prev) => {
        const next = { ...prev }
        delete next[name]
        return next
      })
    }
    if (apiError) setApiError('')
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setApiError('')

    const errors = validateAuthFields(mode, { fullName, email, password })
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      return
    }

    setLoading(true)
    try {
      const endpoint = isSignup ? '/auth/signup' : '/auth/login'
      const payload = isSignup
        ? { full_name: fullName.trim(), email: email.trim(), password }
        : { email: email.trim(), password }

      const data = await api(endpoint, { method: 'POST', body: payload })
      if (!data?.access_token) {
        setApiError(isSignup ? 'Signup did not establish an active session. Please sign in.' : 'Authentication failed. Please try again.')
        return
      }
      localStorage.setItem('token', data.access_token)

      let user = null
      try {
        user = await api('/auth/me')
      } catch {
        user = { email: email.trim(), full_name: fullName.trim() || null }
      }

      onSuccess?.(user)
    } catch (err) {
      setApiError(err?.message || (isSignup ? 'Signup failed. Please try again.' : 'Incorrect email or password.'))
    } finally {
      setLoading(false)
    }
  }

  const inputBase =
    'w-full px-3.5 py-2.5 bg-white border rounded-xl text-sm text-[#172B26] placeholder:text-[#98A2B3] transition-colors focus:outline-none focus:ring-2'
  const validBorder = 'border-[#DBD5C9] focus:border-[#103B2B] focus:ring-[#103B2B]/15'
  const invalidBorder = 'border-[#DC2626] focus:border-[#DC2626] focus:ring-[#DC2626]/15'

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {apiError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] px-3.5 py-2.5 rounded-xl text-sm"
        >
          <span className="mt-0.5 shrink-0 font-bold" aria-hidden="true">!</span>
          <span>{apiError}</span>
        </div>
      )}

      {isSignup && (
        <div>
          <label
            htmlFor="signup-name"
            className="block text-xs font-medium text-[#374B44] mb-1.5"
          >
            Full Name
          </label>
          <input
            id="signup-name"
            name="fullName"
            type="text"
            autoComplete="name"
            required
            autoFocus
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value)
              clearFieldError('fullName')
            }}
            placeholder="Aarav Sharma"
            aria-invalid={Boolean(fieldErrors.fullName)}
            aria-describedby={fieldErrors.fullName ? 'signup-name-error' : undefined}
            className={`${inputBase} ${fieldErrors.fullName ? invalidBorder : validBorder}`}
          />
          {fieldErrors.fullName && (
            <p id="signup-name-error" className="mt-1 text-xs text-[#DC2626]">
              {fieldErrors.fullName}
            </p>
          )}
        </div>
      )}

      <div>
        <label
          htmlFor={`${prefix}-email`}
          className="block text-xs font-medium text-[#374B44] mb-1.5"
        >
          Email
        </label>
        <input
          id={`${prefix}-email`}
          name="email"
          type="email"
          autoComplete="email"
          required
          autoFocus={!isSignup && autoFocusEmail}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value)
            clearFieldError('email')
          }}
          placeholder="you@example.com"
          aria-invalid={Boolean(fieldErrors.email)}
          aria-describedby={fieldErrors.email ? `${prefix}-email-error` : undefined}
          className={`${inputBase} ${fieldErrors.email ? invalidBorder : validBorder}`}
        />
        {fieldErrors.email && (
          <p id={`${prefix}-email-error`} className="mt-1 text-xs text-[#DC2626]">
            {fieldErrors.email}
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor={`${prefix}-password`}
          className="block text-xs font-medium text-[#374B44] mb-1.5"
        >
          Password
        </label>
        <div className="relative">
          <input
            id={`${prefix}-password`}
            name="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete={isSignup ? 'new-password' : 'current-password'}
            required
            value={password}
            onChange={(e) => {
              setPassword(e.target.value)
              clearFieldError('password')
            }}
            placeholder={isSignup ? 'Minimum 8 characters' : '••••••••'}
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby={fieldErrors.password ? `${prefix}-password-error` : undefined}
            className={`${inputBase} pr-10 ${fieldErrors.password ? invalidBorder : validBorder}`}
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-[#667085] hover:text-[#103B2B] hover:bg-[#F8F7F3] transition-colors cursor-pointer"
          >
            {showPassword ? <EyeClosedIcon /> : <EyeOpenIcon />}
          </button>
        </div>
        {fieldErrors.password ? (
          <p id={`${prefix}-password-error`} className="mt-1 text-xs text-[#DC2626]">
            {fieldErrors.password}
          </p>
        ) : isSignup ? (
          <p className="mt-1 text-[11px] text-[#667085]">
            At least 8 characters, not solely numeric.
          </p>
        ) : null}
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full py-2.5 px-5 bg-[#103B2B] hover:bg-[#0B2A1E] disabled:opacity-60 text-white font-medium text-sm rounded-full transition-colors flex items-center justify-center gap-2 cursor-pointer mt-2"
      >
        {loading && (
          <span
            className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin"
            aria-hidden="true"
          />
        )}
        <span>
          {loading
            ? isSignup
              ? 'Creating account...'
              : 'Signing in...'
            : isSignup
              ? 'Create Account'
              : 'Sign In'}
        </span>
      </button>

      <div className="pt-2 text-center text-sm text-[#667085]">
        {isSignup ? 'Already have an account? ' : "Don't have an account? "}
        {onSwitchMode ? (
          <button
            type="button"
            onClick={() => onSwitchMode(isSignup ? 'login' : 'signup')}
            className="text-[#103B2B] font-medium hover:underline underline-offset-4 cursor-pointer"
          >
            {isSignup ? 'Sign in' : 'Create one'}
          </button>
        ) : (
          <Link
            to={switchLinkTo || (isSignup ? '/login' : '/signup')}
            state={switchLinkState}
            className="text-[#103B2B] font-medium hover:underline underline-offset-4"
          >
            {isSignup ? 'Sign in' : 'Create one'}
          </Link>
        )}
      </div>
    </form>
  )
}
