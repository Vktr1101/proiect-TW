import { useState } from 'react'
import { useAction } from '../hooks/useAction.js'
import ErrorMessage from './ErrorMessage.jsx'

// Formular pentru numele unui proiect sau panou, la creare si la modificare
// onSave primeste { name } sau { name, description } si intoarce o promisiune
function NameForm({ label, initial = {}, withDescription = false, submitLabel, onSave, onClose }) {
  const [name, setName] = useState(initial.name ?? '')
  const [description, setDescription] = useState(initial.description ?? '')
  const { run, busy, error } = useAction()

  const handleSubmit = async (event) => {
    event.preventDefault()
    const data = withDescription ? { name, description } : { name }
    if (await run(() => onSave(data))) {
      onClose()
    }
  }

  return (
    <form className="form" onSubmit={handleSubmit}>
      <label className="field">
        {label}
        <input value={name} onChange={(event) => setName(event.target.value)} maxLength={120} required autoFocus />
      </label>
      {withDescription && (
        <label className="field">
          Descriere (optional)
          <textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={5000} rows={3} />
        </label>
      )}
      <ErrorMessage error={error} />
      <div className="actions">
        <button type="submit" className="button button-primary" disabled={busy}>{submitLabel}</button>
        <button type="button" className="button" onClick={onClose} disabled={busy}>Renunta</button>
      </div>
    </form>
  )
}

export default NameForm
