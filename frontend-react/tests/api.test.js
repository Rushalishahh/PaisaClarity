import test from 'node:test'
import assert from 'node:assert/strict'
import { api, apiDownload, ApiError } from '../src/api.js'

function setupBrowserGlobals(fetchImpl) {
  const storage = new Map()
  const assignedUrls = []

  globalThis.localStorage = {
    getItem: (k) => (storage.has(k) ? storage.get(k) : null),
    setItem: (k, v) => storage.set(k, String(v)),
    removeItem: (k) => storage.delete(k),
    clear: () => storage.clear(),
  }

  globalThis.window = {
    location: {
      assign: (url) => assignedUrls.push(url),
    },
  }

  globalThis.fetch = fetchImpl
  return { storage, assignedUrls }
}

test('api serializes JSON body exactly once and attaches Authorization header', async () => {
  const calls = []
  const { storage } = setupBrowserGlobals(async (url, opts) => {
    calls.push({ url, opts })
    return {
      ok: true,
      status: 200,
      json: async () => ({ id: 42 }),
    }
  })

  storage.set('token', 'jwt-token-123')
  const result = await api('/budgets', {
    method: 'POST',
    body: { month: 12, year: 2026, total_budget_limit: 50000 },
  })

  assert.deepEqual(result, { id: 42 })
  assert.equal(calls.length, 1)
  assert.equal(calls[0].opts.headers.Authorization, 'Bearer jwt-token-123')
  assert.equal(calls[0].opts.headers['Content-Type'], 'application/json')
  // Must parse into exact object (not double-serialized JSON string)
  const parsed = JSON.parse(calls[0].opts.body)
  assert.equal(typeof parsed, 'object')
  assert.equal(parsed.month, 12)
})

test('api passes FormData untouched without manual Content-Type boundary', async () => {
  const calls = []
  setupBrowserGlobals(async (url, opts) => {
    calls.push({ url, opts })
    return {
      ok: true,
      status: 200,
      json: async () => ({ rows: 6 }),
    }
  })

  const form = new FormData()
  form.append('file', new Blob(['Date,Description,Amount\n2026-12-01,Coffee,120'], { type: 'text/csv' }), 'demo.csv')

  const result = await api('/upload-statement', { method: 'POST', body: form })
  assert.deepEqual(result, { rows: 6 })
  assert.equal(calls[0].opts.body, form)
  assert.equal(calls[0].opts.headers['Content-Type'], undefined)
})

test('api builds clean query parameters ignoring null/empty values', async () => {
  const calls = []
  setupBrowserGlobals(async (url, opts) => {
    calls.push({ url, opts })
    return { ok: true, status: 200, json: async () => ({ items: [] }) }
  })

  await api('/transactions', {
    params: { page: 2, category: 'Food', search: '', account_id: null, sort_order: 'desc' },
  })

  assert.equal(
    calls[0].url,
    'http://localhost:8000/transactions?page=2&category=Food&sort_order=desc'
  )
})

test('api preserves 401 errors during /auth/login and /auth/signup without redirecting', async () => {
  const { storage, assignedUrls } = setupBrowserGlobals(async () => ({
    ok: false,
    status: 401,
    json: async () => ({ detail: 'Incorrect email or password' }),
  }))

  storage.set('token', 'existing-token')

  await assert.rejects(
    () => api('/auth/login', { method: 'POST', body: { email: 'a@b.com', password: 'wrong' } }),
    (err) => err instanceof ApiError && err.status === 401 && err.message === 'Incorrect email or password'
  )

  assert.equal(assignedUrls.length, 0)
  assert.equal(storage.get('token'), 'existing-token')
})

test('api clears token and redirects to /login on protected 401 responses', async () => {
  const { storage, assignedUrls } = setupBrowserGlobals(async () => ({
    ok: false,
    status: 401,
    json: async () => ({ detail: 'Could not validate credentials' }),
  }))

  storage.set('token', 'expired-token')

  await assert.rejects(
    () => api('/accounts'),
    (err) => err instanceof ApiError && err.status === 401
  )

  assert.equal(storage.get('token'), undefined)
  assert.deepEqual(assignedUrls, ['/login'])
})

test('api formats HTTP 422 FastAPI validation error arrays cleanly', async () => {
  setupBrowserGlobals(async () => ({
    ok: false,
    status: 422,
    json: async () => ({
      detail: [
        { loc: ['body', 'password'], msg: 'Password must be at least 8 characters' },
        { loc: ['body', 'email'], msg: 'value is not a valid email address' },
      ],
    }),
  }))

  await assert.rejects(
    () => api('/auth/signup', { method: 'POST', body: { email: 'bad', password: '123' } }),
    (err) =>
      err instanceof ApiError &&
      err.status === 422 &&
      err.message.includes('password: Password must be at least 8 characters') &&
      err.message.includes('email: value is not a valid email address')
  )
})

test('api maps network failures to clear offline ApiError and handles empty 204 bodies', async () => {
  setupBrowserGlobals(async () => {
    throw new TypeError('Failed to fetch')
  })

  await assert.rejects(
    () => api('/insights'),
    (err) => err instanceof ApiError && err.status === 0 && err.message.includes('Cannot reach the server')
  )

  setupBrowserGlobals(async () => ({
    ok: true,
    status: 204,
    json: async () => {
      throw new SyntaxError('Unexpected end of JSON input')
    },
  }))

  const emptyResult = await api('/budgets/1', { method: 'DELETE' })
  assert.equal(emptyResult, null)
})

test('apiDownload attaches token, appends query params, parses filename, and handles 401', async () => {
  const calls = []
  const fakeBlob = new Blob(['Date,Amount\n2026-12-01,100'], { type: 'text/csv' })
  const { storage } = setupBrowserGlobals(async (url, opts) => {
    calls.push({ url, opts })
    return {
      ok: true,
      status: 200,
      headers: new Headers({
        'content-type': 'text/csv',
        'content-disposition': 'attachment; filename="paisaclarity_tx.csv"',
      }),
      blob: async () => fakeBlob,
    }
  })

  storage.set('token', 'report-jwt')
  const dl = await apiDownload('/reports/export/csv', {
    params: { start_date: '2026-12-01', end_date: '2026-12-05' },
  })

  assert.equal(calls[0].url, 'http://localhost:8000/reports/export/csv?start_date=2026-12-01&end_date=2026-12-05')
  assert.equal(calls[0].opts.headers.Authorization, 'Bearer report-jwt')
  assert.equal(dl.filename, 'paisaclarity_tx.csv')
  assert.equal(dl.blob, fakeBlob)

  // Verify 401 redirect on protected download
  const { assignedUrls: dlRedirects } = setupBrowserGlobals(async () => ({
    ok: false,
    status: 401,
    json: async () => ({ detail: 'Unauthorized' }),
  }))
  await assert.rejects(
    () => apiDownload('/reports/export/pdf'),
    (err) => err instanceof ApiError && err.status === 401
  )
  assert.deepEqual(dlRedirects, ['/login'])
  assert.equal(globalThis.localStorage.getItem('token'), null)
})

test('api times out hung requests with status 408 using AbortController', async () => {
  setupBrowserGlobals(
    (_url, opts) =>
      new Promise((_resolve, reject) => {
        opts.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
      })
  )

  await assert.rejects(
    () => api('/slow-endpoint', { timeout: 25 }),
    (err) => err instanceof ApiError && err.status === 408 && /timed out/i.test(err.message)
  )
})

test('api preserves protected pathname as ?next= on 401 redirect', async () => {
  const { storage, assignedUrls } = setupBrowserGlobals(async () => ({
    ok: false,
    status: 401,
    json: async () => ({ detail: 'Expired' }),
  }))
  globalThis.window.location.pathname = '/budgets'
  globalThis.window.location.search = '?month=12'
  storage.set('token', 'old-token')

  await assert.rejects(
    () => api('/budgets'),
    (err) => err instanceof ApiError && err.status === 401
  )
  assert.equal(globalThis.localStorage.getItem('token'), null)
  assert.equal(assignedUrls[0], '/login?next=%2Fbudgets%3Fmonth%3D12')
})
