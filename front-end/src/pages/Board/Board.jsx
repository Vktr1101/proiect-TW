import { useParams } from 'react-router-dom'

function Board() {
  const { boardId } = useParams()

  // Fara clasa "page": panoul foloseste toata latimea ecranului
  return (
    <section>
      <h1>Panoul {boardId}</h1>
      <p>Coloanele si sarcinile se fac pe ramura m3-panou.</p>
    </section>
  )
}

export default Board
