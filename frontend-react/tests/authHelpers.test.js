import test from 'node:test'
import assert from 'node:assert/strict'
import { getSafeReturnPath, validateAuthFields } from '../src/components/auth/authHelpers.js'

test('getSafeReturnPath allows safe internal protected paths', () => {
  assert.equal(getSafeReturnPath({ from: { pathname: '/dashboard', search: '' } }), '/dashboard')
  assert.equal(getSafeReturnPath({ from: { pathname: '/budgets', search: '?month=12' } }), '/budgets?month=12')
  assert.equal(getSafeReturnPath({ from: '/reports' }), '/reports')
})

test('getSafeReturnPath blocks external, protocol-relative, backslash, and auth loop URLs', () => {
  assert.equal(getSafeReturnPath(null), null)
  assert.equal(getSafeReturnPath({ from: 'https://evil.example' }), null)
  assert.equal(getSafeReturnPath({ from: '//evil.example' }), null)
  assert.equal(getSafeReturnPath({ from: '/\\evil' }), null)
  assert.equal(getSafeReturnPath({ from: { pathname: '/login' } }), null)
  assert.equal(getSafeReturnPath({ from: { pathname: '/signup' } }), null)
})

test('validateAuthFields enforces signup password and name constraints', () => {
  const errShort = validateAuthFields('signup', {
    fullName: 'Aarav',
    email: 'aarav@example.com',
    password: 'short',
  })
  assert.ok(errShort.password)

  const errDigits = validateAuthFields('signup', {
    fullName: 'Aarav',
    email: 'aarav@example.com',
    password: '12345678',
  })
  assert.ok(errDigits.password)

  const valid = validateAuthFields('signup', {
    fullName: 'Aarav Sharma',
    email: 'aarav@example.com',
    password: 'StrongPassword@2026!',
  })
  assert.deepEqual(valid, {})
})

