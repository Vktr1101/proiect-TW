import { createRequire } from 'node:module'
import { API_URL, JWT_SECRET, SITE_URL } from './config.js'

// Folosim pachetul deja instalat in back-end, cu care serverul verifica token-ul
const jwt = createRequire(new URL('../../back-end/package.json', import.meta.url))('jsonwebtoken')

// Pune in browser acelasi cookie pe care il pune serverul dupa login-ul cu Google
export const loginAs = (context, user) => context.addCookies([{
  name: 'token',
  value: jwt.sign({ id: user.id }, JWT_SECRET, { expiresIn: '1h' }),
  url: SITE_URL,
  httpOnly: true,
  sameSite: 'Lax',
}])

// Trimite o cerere direct la API, ca utilizatorul logat in browserul respectiv
// Exemplu: const project = await callApi(context, 'post', '/projects/create', { name: 'Proiect' })
export const callApi = async (context, method, path, data) => {
  const res = await context.request[method](`${API_URL}${path}`, { data })
  if (!res.ok()) {
    throw new Error(`${method} ${path}: ${res.status()} ${await res.text()}`)
  }
  return res.status() === 204 ? null : res.json()
}
