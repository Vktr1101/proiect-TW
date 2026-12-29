export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api'

// Eroarea primita de la server: { error: { code, message, details } }
// status este 0 cand serverul nu a raspuns deloc
export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

// Functia apelata cand serverul spune ca nu mai suntem logati (401)
let onUnauthorized = () => {}

export const setUnauthorizedHandler = (handler) => {
  onUnauthorized = handler
}

const request = async (method, path, body) => {
  const options = { method, credentials: 'include' }
  if (body !== undefined) {
    options.headers = { 'Content-Type': 'application/json' }
    options.body = JSON.stringify(body)
  }

  let res
  try {
    res = await fetch(`${API_URL}${path}`, options)
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Nu ma pot conecta la server. Este pornit back-end-ul?')
  }

  if (res.status === 204) {
    return null
  }

  // Un raspuns care nu este JSON (de exemplu de la un proxy) devine null
  const data = await res.json().catch(() => null)
  if (res.ok) {
    return data
  }

  if (res.status === 401) {
    onUnauthorized()
  }
  const { code = 'UNKNOWN_ERROR', message = 'Serverul a raspuns cu o eroare.', details } = data?.error ?? {}
  throw new ApiError(res.status, code, message, details)
}

// Exemplu: await api.post('/projects/create', { name: 'Proiect' })
export const api = {
  get: (path) => request('GET', path),
  post: (path, body) => request('POST', path, body),
  patch: (path, body) => request('PATCH', path, body),
  delete: (path) => request('DELETE', path),
}
