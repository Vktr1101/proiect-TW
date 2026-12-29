import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { useUser } from '../../hooks/useUser.js'
import ErrorMessage from '../ErrorMessage.jsx'
import './Layout.css'

// Bara de sus si, sub ea, pagina curenta
function Layout() {
  const { user, logout } = useUser()
  const [error, setError] = useState(null)

  const handleLogout = async () => {
    try {
      await logout()
    } catch (err) {
      setError(err)
    }
  }

  return (
    <>
      <header className="layout-header">
        <nav>
          <NavLink to="/projects" className="layout-link">Proiecte</NavLink>
        </nav>
        <div className="layout-user">
          <NavLink to="/profile" className="layout-link layout-name" title="Profilul meu">{user.name}</NavLink>
          <button type="button" className="button" onClick={handleLogout}>Deconectare</button>
        </div>
      </header>
      <main className="layout-content">
        <ErrorMessage error={error} />
        <Outlet />
      </main>
    </>
  )
}

export default Layout
