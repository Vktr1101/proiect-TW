import { Navigate, Outlet } from 'react-router-dom'
import { useUser } from '../hooks/useUser.js'
import ErrorMessage from './ErrorMessage.jsx'
import Loading from './Loading.jsx'

// Paginile din interiorul ei se vad doar dupa login
function ProtectedRoute() {
  const { user, loading, error, reload } = useUser()

  if (loading) {
    return <Loading />
  }
  // Serverul nu raspunde: nu stim daca esti logat, deci nu te trimitem la login
  if (error) {
    return <ErrorMessage error={error} onRetry={reload} />
  }
  return user ? <Outlet /> : <Navigate to="/login" replace />
}

export default ProtectedRoute
