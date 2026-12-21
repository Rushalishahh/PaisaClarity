/*
 * One small wrapper around fetch used by every page, so auth and error
 * handling can't drift between them:
 *
 * - attaches the Bearer token from localStorage when logged in
 * - JSON bodies are serialized automatically; FormData bodies are passed
 *   through untouched (the browser must set the multipart Content-Type
 *   with its boundary - setting it manually breaks the upload)
 * - on 401 the token is cleared and the user is sent to /login
 * - non-2xx responses throw ApiError with the backend's `detail` message
 *   (FastAPI puts the human-readable error there)
 */
import { API_BASE } from './config.js'

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message)
    this.name = 'ApiError'
    this.status = status // 0 means the network itself failed (backend down)
    this.data = data
  }
}

function buildRequestUrl(path, params) {
  if (!params || typeof params !== 'object') {
    return `${API_BASE}${path}`
  }
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      search.append(key, String(value))
    }
  }
  const qs = search.toString()
  if (!qs) return `${API_BASE}${path}`
  const sep = path.includes('?') ? '&' : '?'
  return `${API_BASE}${path}${sep}${qs}`
}

async function parseErrorMessage(res) {
  let data
  try {
    data = await res.json()
  } catch {
    return { data: null, message: `Request failed (${res.status})` }
  }
  const detail = data?.detail
  let message = data?.message || `Request failed (${res.status})`
  if (typeof detail === 'string') {
    message = detail
  } else if (Array.isArray(detail) && detail.length > 0) {
    message = detail
      .map((d) => {
        const loc = Array.isArray(d.loc) ? d.loc.filter((p) => p !== 'body').join('.') : ''
        return loc ? `${loc}: ${d.msg}` : (d.msg || 'Validation error')
      })
      .join('; ')
  } else if (detail && typeof detail === 'object' && detail.message) {
    message = detail.message
  }
  return { data, message }
}

export async function api(path, { method = 'GET', body, params, headers = {} } = {}) {
  const opts = { method, headers: { ...headers } }

  const token = localStorage.getItem('token')
  if (token) opts.headers.Authorization = `Bearer ${token}`

  if (body instanceof FormData) {
    opts.body = body
  } else if (body !== undefined) {
    opts.headers['Content-Type'] = 'application/json'
    opts.body = typeof body === 'string' ? body : JSON.stringify(body)
  }

  let res
  try {
    res = await fetch(buildRequestUrl(path, params), opts)
  } catch {
    throw new ApiError('Cannot reach the server — is the backend running?', 0, null)
  }

  const isAuthAttempt = path.startsWith('/auth/login') || path.startsWith('/auth/signup')
  if (res.status === 401 && !isAuthAttempt) {
    localStorage.removeItem('token')
    window.location.assign('/login')
    throw new ApiError('Session expired — please log in again.', 401, null)
  }

  if (!res.ok) {
    const { data, message } = await parseErrorMessage(res)
    throw new ApiError(message, res.status, data)
  }

  let data = null
  try {
    data = await res.json()
  } catch {
    // Empty or non-JSON body (e.g. 204) - treat as null.
  }

  return data
}

export async function apiDownload(path, { params, headers = {} } = {}) {
  const reqHeaders = { ...headers }
  const token = localStorage.getItem('token')
  if (token) reqHeaders.Authorization = `Bearer ${token}`

  let res
  try {
    res = await fetch(buildRequestUrl(path, params), { headers: reqHeaders })
  } catch {
    throw new ApiError('Cannot reach the server — is the backend running?', 0, null)
  }

  if (res.status === 401) {
    localStorage.removeItem('token')
    window.location.assign('/login')
    throw new ApiError('Session expired — please log in again.', 401, null)
  }

  if (!res.ok) {
    const { data, message } = await parseErrorMessage(res)
    throw new ApiError(message, res.status, data)
  }

  const blob = await res.blob()
  const disposition = res.headers?.get?.('content-disposition') || ''
  const match = disposition.match(/filename\*?=(?:UTF-8''|")?([^";\n]+)"?/i)
  const filename = match ? match[1].trim() : null
  return { blob, filename, contentType: res.headers?.get?.('content-type') || blob.type || '' }
}
