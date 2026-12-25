import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import heroImg from '../../assets/hero.jpeg'
import './Login.css'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api'

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}

function Login() {
  const [searchParams] = useSearchParams()
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(
    searchParams.get('error') ? 'Autentificarea cu Google nu a reusit. Incearca din nou' : ''
  )

  // Cookie-ul este httpOnly, deci doar serverul ne poate spune cine este logat
  useEffect(() => {
    fetch(`${API_URL}/auth/me`, { credentials: 'include' })
      .then(async (res) => {
        if (res.ok) {
          setUser(await res.json())
          setError('')
        } else if (res.status !== 401) {
          setError('Serverul a răspuns cu o eroare.')
        }
      })
      .catch(() => setError('Nu ma pot conecta la server. Este pornit back-end-ul?'))
      .finally(() => setLoading(false))
  }, [])

  const handleLogout = async () => {
    try {
      const res = await fetch(`${API_URL}/auth/logout`, { method: 'POST', credentials: 'include' })
      if (!res.ok) {
        throw new Error()
      }
      setUser(null)
      setError('')
    } catch {
      setError('Deconectarea nu a reusit')
    }
  }

  return (
    <main className="login">
      <h1>Spațiu colaborativ</h1>

      {error && <p className="login-error" role="alert">{error}</p>}

      {loading && <p>Se incarca...</p>}

      {!loading && user && (
        <>
          <img className="login-hero" src={heroImg} width="1073" height="1097" alt="Selfie in oglinda la frizerie" />
          <p>Esti autentificat ca <strong>{user.name}</strong></p>
          <p>{user.email}</p>
          <button type="button" className="login-button" onClick={handleLogout}>Deconectare</button>
        </>
      )}

      {!loading && !user && (
        // Link obisnuit, nu fetch: browserul trebuie sa ajunga pe pagina Google
        <a className="login-button" href={`${API_URL}/auth/google`}>
          <GoogleIcon />
          Continua cu Google
        </a>
      )}
    </main>
  )
}

export default Login
