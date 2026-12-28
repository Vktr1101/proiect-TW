import { useParams } from 'react-router-dom'

function TaskList() {
  const { projectId } = useParams()

  return (
    <section className="page">
      <h1>Sarcinile proiectului {projectId}</h1>
      <p>Lista cu filtre se face pe ramura m3-lista-sarcini.</p>
    </section>
  )
}

export default TaskList
