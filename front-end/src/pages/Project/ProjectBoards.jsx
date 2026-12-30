import { useState } from 'react'
import { Link } from 'react-router-dom'
import ConfirmDialog from '../../components/ConfirmDialog/ConfirmDialog.jsx'
import NameForm from '../../components/NameForm.jsx'
import { api } from '../../lib/api.js'
import ColumnsForm from './ColumnsForm.jsx'

function ProjectBoards({ projectId, boards, isManager, onChanged }) {
  // Ce formular este deschis: { type: 'create' | 'rename' | 'columns' | 'delete', boardId }
  const [open, setOpen] = useState(null)
  const close = () => setOpen(null)
  const isOpen = (type, board) => open?.type === type && open.boardId === board.id
  const boardToDelete = open?.type === 'delete' ? boards.find((board) => board.id === open.boardId) : null

  // Dupa fiecare modificare, pagina isi reciteste datele
  const save = async (request) => {
    await request
    await onChanged()
  }

  return (
    <section>
      <div className="heading">
        <h2>Panouri</h2>
        {isManager && open?.type !== 'create' && (
          <button type="button" className="button" onClick={() => setOpen({ type: 'create' })}>Panou nou</button>
        )}
      </div>

      {open?.type === 'create' && (
        <NameForm
          label="Numele panoului"
          submitLabel="Creeaza panoul"
          onSave={(data) => save(api.post(`/projects/${projectId}/boards/create`, data))}
          onClose={close}
        />
      )}

      {boards.length === 0 && <p>Proiectul nu are inca niciun panou.</p>}

      <ul className="project-rows">
        {boards.map((board) => (
          <li key={board.id} className="project-row">
            {isOpen('rename', board) ? (
              <NameForm
                label="Numele panoului"
                initial={board}
                submitLabel="Salveaza"
                onSave={(data) => save(api.patch(`/boards/${board.id}/update`, data))}
                onClose={close}
              />
            ) : (
              <Link to={`/projects/${projectId}/boards/${board.id}`} className="link">{board.name}</Link>
            )}
            {isManager && !isOpen('rename', board) && !isOpen('columns', board) && (
              <div className="actions">
                <button type="button" className="button" onClick={() => setOpen({ type: 'rename', boardId: board.id })}>Redenumeste</button>
                <button type="button" className="button" onClick={() => setOpen({ type: 'columns', boardId: board.id })}>Coloane</button>
                <button type="button" className="button button-danger" onClick={() => setOpen({ type: 'delete', boardId: board.id })}>Sterge</button>
              </div>
            )}
            {isOpen('columns', board) && (
              <ColumnsForm
                columns={board.columns}
                onSave={(columns) => save(api.patch(`/boards/${board.id}/columns/update`, { columns }))}
                onClose={close}
              />
            )}
          </li>
        ))}
      </ul>

      {boardToDelete && (
        <ConfirmDialog
          title={`Stergi panoul "${boardToDelete.name}"?`}
          confirmLabel="Sterge definitiv"
          onConfirm={() => save(api.delete(`/boards/${boardToDelete.id}/delete`))}
          onClose={close}
        >
          Se sterg si sarcinile de pe el, cu tot cu comentarii. Nu se poate anula.
        </ConfirmDialog>
      )}
    </section>
  )
}

export default ProjectBoards
