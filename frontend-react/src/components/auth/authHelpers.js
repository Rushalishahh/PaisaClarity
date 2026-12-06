/**
 * Shared authentication validation and safe post-login redirect helpers.
 */

export const DEFAULT_POST_AUTH_ROUTE = '/dashboard'

export function getSafeReturnPath(state) {
  const rawFrom = state?.from
  if (!rawFrom) return null

  let candidate = null
  if (typeof rawFrom === 'string') {
    candidate = rawFrom
  } else if (typeof rawFrom === 'object' && typeof rawFrom.pathname === 'string') {
    const search = typeof rawFrom.search === 'string' ? rawFrom.search : ''
    candidate = `${rawFrom.pathname}${search}`
  }

  if (!candidate) return null
  if (!candidate.startsWith('/') || candidate.startsWith('//') || candidate.includes('\\')) {
    return null
  }
  const pathnameOnly = candidate.split('?')[0].split('#')[0]
  if (pathnameOnly === '/' || pathnameOnly === '/login' || pathnameOnly === '/signup') {
    return null
  }
  return candidate
}

export function getPostAuthDestination(state, fallback = DEFAULT_POST_AUTH_ROUTE) {
  return getSafeReturnPath(state) || fallback
}

export function validateAuthFields(mode, { fullName = '', email = '', password = '' }) {
  const errors = {}
  const trimmedEmail = email.trim()
  const trimmedName = fullName.trim()

  if (mode === 'signup') {
    if (!trimmedName) {
      errors.fullName = 'Please enter your full name.'
    } else if (trimmedName.length < 2) {
      errors.fullName = 'Full name must be at least 2 characters.'
    }
  }

  if (!trimmedEmail) {
    errors.email = 'Please enter your email address.'
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    errors.email = 'Please enter a valid email address.'
  }

  if (!password) {
    errors.password = 'Please enter your password.'
  } else if (mode === 'signup') {
    if (password.length < 8) {
      errors.password = 'Password must be at least 8 characters.'
    } else if (/^\d+$/.test(password)) {
      errors.password = 'Password cannot consist solely of digits.'
    } else if (new TextEncoder().encode(password).length > 72) {
      errors.password = 'Password must not exceed 72 UTF-8 bytes.'
    }
  }

  return errors
}

