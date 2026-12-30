import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import ConfirmDialog from '../../components/ConfirmDialog/ConfirmDialog.jsx'
import ErrorMessage from '../../components/ErrorMessage.jsx'
import Loading from '../../components/Loading.jsx'
import NameForm from '../../components/NameForm.jsx'
import { api } from '../../lib/api.js'
import { ROLE_LABELS } from '../../lib/roles.js'
import ProjectBoards from './ProjectBoards.jsx'
import ProjectMembers from './ProjectMembers.jsx'
import './Project.css'

function ProjectDetails({ projectId }) {
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)

  // Se apeleaza si dupa fiecare modificare, ca pagina sa arate mereu ce este in baza de date,
  // inclusiv rolul meu, daca tocmai l-am schimbat
  const load = useCallback(() => (
    Promise.all([
      api.get(`/projects/${projectId}/details`),
      api.get(`/projects/${projectId}/boards/all`),
      api.get(`/projects/${projectId}/members/all`),
    ])
      .then(([project, boards, members]) => {
        setData({ project, boards, members })
        setError(null)
      })
      .catch(setError)
  ), [projectId])

  useEffect(() => {
    load()
  }, [load])

  if (error) {
    return (
      <section className="page">
        <ErrorMessage error={error} onRetry={load} />
        <p className="status-message"><Link to="/projects" className="link">Inapoi la proiecte</Link></p>
      </section>
    )
  }
  if (!data) {
    return <Loading />
  }

  const { project, boards, members } = data
  // Serverul verifica rolul la fiecare cerere; aici doar ascundem butoanele
  const isManager = project.role === 'MANAGER'

  const updateProject = async (changes) => {
    await api.patch(`/projects/${projectId}/update`, changes)
    await load()
  }

  const deleteProject = async () => {
    await api.delete(`/projects/${projectId}/delete`)
    navigate('/projects', { replace: true })
  }

  return (
    <div className="page project">
      <section>
        {editing ? (
          <NameForm
            label="Numele proiectului"
            initial={project}
            withDescription
            submitLabel="Salveaza"
            onSave={updateProject}
            onClose={() => setEditing(false)}
          />
        ) : (
          <>
            <div className="heading">
              <h1>{project.name}</h1>
              {isManager && (
                <div className="actions">
                  <button type="button" className="button" onClick={() => setEditing(true)}>Modifica proiectul</button>
                  <button type="button" className="button button-danger" onClick={() => setDeleting(true)}>Sterge proiectul</button>
                </div>
              )}
            </div>
            {project.description && <p className="project-description">{project.description}</p>}
            <p>Rolul tau: {ROLE_LABELS[project.role]}</p>
          </>
        )}
        <p><Link to={`/projects/${projectId}/tasks`} className="link">Toate sarcinile proiectului</Link></p>
      </section>

      <ProjectBoards projectId={projectId} boards={boards} isManager={isManager} onChanged={load} />
      <ProjectMembers projectId={projectId} members={members} isManager={isManager} onChanged={load} />

      {deleting && (
        <ConfirmDialog
          title={`Stergi proiectul "${project.name}"?`}
          confirmLabel="Sterge definitiv"
          onConfirm={deleteProject}
          onClose={() => setDeleting(false)}
        >
          Se sterg si panourile, sarcinile, comentariile si istoricul lui. Nu se poate anula.
        </ConfirmDialog>
      )}
    </div>
  )
}

function Project() {
  const { projectId } = useParams()
  // key: alt proiect inseamna o pagina noua, fara date ramase de la cel dinainte
  return <ProjectDetails key={projectId} projectId={projectId} />
}

export default Project
