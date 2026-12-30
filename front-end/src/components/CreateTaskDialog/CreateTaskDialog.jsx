import { useEffect, useState } from 'react'
import { api } from '../../lib/api.js'
import ErrorMessage from '../ErrorMessage.jsx'
import './CreateTaskDialog.css'

// Fereastra pentru crearea unei sarcini noi (apare in coloana TODO)
function CreateTaskDialog({ boardId, members, currentUser, isManager, onCreated, onClose }) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState('MEDIUM')
  const [dueDate, setDueDate] = useState('')
  const [assigneeId, setAssigneeId] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !saving) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose, saving])

  // Serverul decide permisiunile; interfata arata doar optiunile permise rolului
  const assignableMembers = isManager
    ? members
    : members.filter((member) => member.userId === currentUser?.id)

  const handleSubmit = async (event) => {
    event.preventDefault()
    const trimmedTitle = title.trim()
    if (!trimmedTitle) {
      setError({ message: 'Titlul este obligatoriu.' })
      return
    }

    const payload = {
      title: trimmedTitle,
      priority,
    }
    const trimmedDescription = description.trim()
    if (trimmedDescription) {
      payload.description = trimmedDescription
    }
    if (dueDate) {
      payload.dueDate = dueDate
    }
    if (assigneeId) {
      payload.assigneeId = Number(assigneeId)
    }

    setSaving(true)
    setError(null)
    try {
      const created = await api.post(`/boards/${boardId}/tasks/create`, payload)
      onCreated(created)
    } catch (err) {
      setError(err)
    } finally {
      setSaving(false)
    }
  }

  // onMouseDown, nu onClick: altfel fereastra s-ar inchide si cand selectezi text si dai drumul afara
  return (
    <div
      className="dialog-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) {
          onClose()
        }
      }}
    >
      <div className="dialog-panel" role="dialog" aria-modal="true" aria-labelledby="create-task-title">
        <div className="dialog-header">
          <h2 id="create-task-title">Sarcină nouă</h2>
          <button type="button" className="button" onClick={onClose} disabled={saving} aria-label="Închide">
            ×
          </button>
        </div>

        <ErrorMessage error={error} />

        <form className="dialog-form" onSubmit={handleSubmit}>
          <label className="field">
            Titlu
            <input
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={200}
              required
              autoFocus
              disabled={saving}
              placeholder="Ex: Scrie testele pentru panou"
            />
          </label>

          <label className="field">
            Descriere (opțional)
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={5000}
              rows={3}
              disabled={saving}
              placeholder="Detalii utile pentru echipă"
            />
          </label>

          <div className="dialog-row">
            <label className="field">
              Prioritate
              <select
                value={priority}
                onChange={(event) => setPriority(event.target.value)}
                disabled={saving}
              >
                <option value="LOW">Scăzută</option>
                <option value="MEDIUM">Medie</option>
                <option value="HIGH">Ridicată</option>
              </select>
            </label>

            <label className="field">
              Termen-limită (opțional)
              <input
                type="date"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
                disabled={saving}
              />
            </label>
          </div>

          <label className="field">
            Responsabil
            <select
              value={assigneeId}
              onChange={(event) => setAssigneeId(event.target.value)}
              disabled={saving}
            >
              <option value="">Neasignată</option>
              {assignableMembers.map((member) => (
                <option key={member.userId} value={member.userId}>
                  {member.name} ({member.email})
                </option>
              ))}
            </select>
          </label>

          <div className="dialog-actions">
            <button type="button" className="button" onClick={onClose} disabled={saving}>
              Anulează
            </button>
            <button type="submit" className="button button-primary" disabled={saving}>
              {saving ? 'Se salvează...' : 'Creează sarcina'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default CreateTaskDialog
