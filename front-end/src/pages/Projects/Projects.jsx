import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import ErrorMessage from '../../components/ErrorMessage.jsx'
import Loading from '../../components/Loading.jsx'
import NameForm from '../../components/NameForm.jsx'
import { api } from '../../lib/api.js'
import { ROLE_LABELS } from '../../lib/roles.js'
import './Projects.css'

function Projects() {
  const navigate = useNavigate()
  const [projects, setProjects] = useState(null)
  const [error, setError] = useState(null)
  const [creating, setCreating] = useState(false)

  const load = useCallback(() => (
    api.get('/projects/all')
      .then((data) => {
        setProjects(data)
        setError(null)
      })
      .catch(setError)
  ), [])

  useEffect(() => {
    load()
  }, [load])

  const createProject = async (data) => {
    const project = await api.post('/projects/create', data)
    navigate(`/projects/${project.id}`)
  }

  return (
    <section className="page">
      <div className="heading">
        <h1>Proiecte</h1>
        {!creating && (
          <button type="button" className="button button-primary" onClick={() => setCreating(true)}>Proiect nou</button>
        )}
      </div>

      {creating && (
        <NameForm
          label="Numele proiectului"
          withDescription
          submitLabel="Creeaza proiectul"
          onSave={createProject}
          onClose={() => setCreating(false)}
        />
      )}

      {error && <ErrorMessage error={error} onRetry={load} />}
      {!error && !projects && <Loading />}
      {!error && projects?.length === 0 && (
        <p className="status-message">Nu faci parte din niciun proiect. Creeaza unul sau cere unui manager sa te adauge.</p>
      )}
      {!error && projects?.length > 0 && (
        <ul className="project-list">
          {projects.map((project) => (
            <li key={project.id}>
              <Link to={`/projects/${project.id}`} className="project-card">
                <strong>{project.name}</strong>
                {project.description && <span className="project-card-description">{project.description}</span>}
                <span>Rolul tau: {ROLE_LABELS[project.role]}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default Projects
