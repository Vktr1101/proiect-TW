import { useCallback, useEffect, useState } from 'react'
import { UserContext } from '../hooks/useUser.js'
import { api, setUnauthorizedHandler } from '../lib/api.js'

// Tine utilizatorul logat, ca paginile sa nu il ceara fiecare separat
function UserProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Cookie-ul este httpOnly, deci doar serverul ne poate spune cine este logat
  const loadUser = useCallback(() => (
    api.get('/auth/me')
      .then((data) => {
        setUser(data)
        setError(null)
      })
      .catch((err) => {
        setUser(null)
        // 401 inseamna doar ca nimeni nu este logat, nu este o eroare de aratat
        setError(err.status === 401 ? null : err)
      })
      .finally(() => setLoading(false))
  ), [])

  useEffect(() => {
    // Daca sesiunea expira pe parcurs, orice cerere ne aduce inapoi la login
    setUnauthorizedHandler(() => setUser(null))
    loadUser()
    return () => setUnauthorizedHandler(() => {})
  }, [loadUser])

  const reload = () => {
    setLoading(true)
    return loadUser()
  }

  const logout = async () => {
    await api.post('/auth/logout')
    setUser(null)
  }

  return (
    <UserContext value={{ user, loading, error, reload, logout }}>
      {children}
    </UserContext>
  )
}

export default UserProvider
