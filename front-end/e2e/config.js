// Valori folosite de playwright.config.js, startBackend.js si de teste

// Alte porturi decat 3000 si 5173, ca testele sa mearga si cu aplicatia pornita
export const API_PORT = 3001
export const SITE_PORT = 5174
export const API_URL = `http://localhost:${API_PORT}/api`
export const SITE_URL = `http://localhost:${SITE_PORT}`

// Doar pentru teste; serverul de test nu foloseste secretul din .env
export const JWT_SECRET = 'secret-doar-pentru-testele-e2e'

// Create de startBackend.js la fiecare rulare
export const USERS = {
  ana: { id: 1, googleSub: 'e2e-ana', name: 'Ana', email: 'ana@test.ro' },
  dan: { id: 2, googleSub: 'e2e-dan', name: 'Dan', email: 'dan@test.ro' },
}
