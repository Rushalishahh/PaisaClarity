import { useEffect } from 'react'
import BrandMark from '../BrandMark'
import AuthForm from './AuthForm'

export default function AuthModal({
  open,
  mode = 'login',
  onClose,
  onSwitchMode,
  onSuccess,
}) {
  useEffect(() => {
    if (!open) return undefined
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open, onClose])

  if (!open) return null

  const isSignup = mode === 'signup'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#103B2B]/30 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.()
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="relative w-full max-w-md bg-[#F8F7F3] border border-[#DBD5C9] rounded-3xl shadow-2xl p-6 sm:p-8">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="absolute right-4 top-4 w-8 h-8 rounded-full border border-[#DBD5C9] bg-white text-[#5F7A6D] hover:text-[#103B2B] hover:border-[#103B2B]/40 flex items-center justify-center transition-colors cursor-pointer"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>

        <div className="mb-6">
          <div className="mb-4">
            <BrandMark />
          </div>
          <h2
            id="auth-modal-title"
            className="font-serif text-2xl sm:text-[28px] font-medium tracking-tight text-[#103B2B]"
          >
            {isSignup ? 'Create your account' : 'Welcome back'}
          </h2>
          <p className="mt-1.5 text-sm text-[#5F7A6D]">
            {isSignup
              ? 'Bring clarity to your accounts, budgets, and goals in one calm workspace.'
              : 'Sign in to open your personal PaisaClarity dashboard.'}
          </p>
        </div>

        <div className="bg-white border border-[#DBD5C9] rounded-2xl p-5 sm:p-6 shadow-xs">
          <AuthForm
            key={mode}
            mode={mode}
            autoFocusEmail={!isSignup}
            onSwitchMode={onSwitchMode}
            onSuccess={onSuccess}
          />
        </div>
      </div>
    </div>
  )
}
