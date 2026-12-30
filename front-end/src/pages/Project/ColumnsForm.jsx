import { useState } from 'react'
import ErrorMessage from '../../components/ErrorMessage.jsx'
import { useAction } from '../../hooks/useAction.js'

// Titlurile si ordinea celor 5 coloane; ele nu se pot adauga sau sterge
function ColumnsForm({ columns: initialColumns, onSave, onClose }) {
  const [columns, setColumns] = useState(initialColumns)
  const { run, busy, error } = useAction()

  const rename = (status, title) => {
    setColumns(columns.map((column) => (column.status === status ? { ...column, title } : column)))
  }

  // Schimba coloana cu vecina ei: step este -1 (sus) sau 1 (jos)
  const move = (index, step) => {
    const next = [...columns]
    ;[next[index], next[index + step]] = [next[index + step], next[index]]
    setColumns(next)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    // Pozitia este locul din lista
    const changes = columns.map(({ status, title }, position) => ({ status, title, position }))
    if (await run(() => onSave(changes))) {
      onClose()
    }
  }

  return (
    <form className="form" onSubmit={handleSubmit}>
      {columns.map((column, index) => (
        <div key={column.status} className="column-row">
          <label className="field">
            {`Coloana ${index + 1} (${column.status})`}
            <input value={column.title} onChange={(event) => rename(column.status, event.target.value)} maxLength={60} required />
          </label>
          <button type="button" className="button" aria-label={`Muta mai sus: ${column.title}`} onClick={() => move(index, -1)} disabled={index === 0}>↑</button>
          <button type="button" className="button" aria-label={`Muta mai jos: ${column.title}`} onClick={() => move(index, 1)} disabled={index === columns.length - 1}>↓</button>
        </div>
      ))}
      <ErrorMessage error={error} />
      <div className="actions">
        <button type="submit" className="button button-primary" disabled={busy}>Salveaza coloanele</button>
        <button type="button" className="button" onClick={onClose} disabled={busy}>Renunta</button>
      </div>
    </form>
  )
}

export default ColumnsForm
