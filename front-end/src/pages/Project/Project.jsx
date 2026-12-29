import { useParams } from 'react-router-dom'

function Project() {
  const { projectId } = useParams()

  return (
    <section className="page">
      <h1>Proiectul {projectId}</h1>
      <p>Detaliile, panourile si membrii se fac pe ramura m3-proiecte-membri.</p>
    </section>
  )
}

export default Project
