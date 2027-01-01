import { useEffect, useState } from 'react'
import { useHolidayWarning } from '../../hooks/useHolidayWarning.js'
import { api } from '../../lib/api.js'
import { STATUS_LABELS, getAllowedTransitions } from '../../lib/transitions.js'
import ConfirmDialog from '../ConfirmDialog/ConfirmDialog.jsx'
import ConflictDialog from '../ConflictDialog/ConflictDialog.jsx'
import ErrorMessage from '../ErrorMessage.jsx'
import Loading from '../Loading.jsx'
import './TaskDialog.css'

const FIELD_LABELS = {
  title: 'titlu',
  description: 'descriere',
  priority: 'prioritate',
  dueDate: 'termen',
  assigneeId: 'responsabil',
}

const formatDateTime = (value) => {
  if (!value) {
    return ''
  }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return String(value)
  }
  return date.toLocaleString('ro-RO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const describeEvent = (event, statusLabel) => {
  const payload = event.payload || {}
  switch (event.type) {
    case 'TASK_CREATED':
      return 'A creat sarcina.'
    case 'TASK_UPDATED': {
      const keys = Object.keys(payload.changes || {})
      if (keys.length === 0) {
        return 'A actualizat sarcina.'
      }
      const names = keys.map((key) => FIELD_LABELS[key] || key).join(', ')
      return `A modificat: ${names}.`
    }
    case 'TASK_STATUS_CHANGED': {
      const from = statusLabel(payload.from)
      const to = statusLabel(payload.to)
      return payload.reason
        ? `A schimbat starea: ${from} → ${to}. Motiv: „${payload.reason}”`
        : `A schimbat starea: ${from} → ${to}.`
    }
    case 'COMMENT_ADDED':
      return payload.preview
        ? `A adăugat un comentariu: „${payload.preview}”`
        : 'A adăugat un comentariu.'
    default:
      return event.type
  }
}

// Fereastra unei sarcini: detalii, editare, stari (STA), comentarii si istoric
function TaskDialog({
  taskId,
  liveTask,
  columns,
  members,
  currentUser,
  isManager,
  onTaskUpdated,
  onTaskDeleted,
  onClose,
}) {
  const [task, setTask] = useState(null)
  const [comments, setComments] = useState([])
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  // Starea formularului de editare
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState('MEDIUM')
  const [dueDate, setDueDate] = useState('')
  const [assigneeId, setAssigneeId] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(null)
  const [saveMessage, setSaveMessage] = useState('')

  // Starea tranzitiilor de stare (STA)
  const [pendingTransition, setPendingTransition] = useState(null)
  const [reason, setReason] = useState('')
  const [transitioning, setTransitioning] = useState(false)
  const [transitionError, setTransitionError] = useState(null)

  // Starea comentariilor
  const [commentBody, setCommentBody] = useState('')
  const [commenting, setCommenting] = useState(false)
  const [commentError, setCommentError] = useState(null)

  // Conflict 409 (U3) si avertisment sarbatoare legala (Nager.Date)
  const [conflict, setConflict] = useState(null)
  const [transitionConflictTask, setTransitionConflictTask] = useState(null)
  const holiday = useHolidayWarning(dueDate)

  // Confirmare stergere
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)

  const syncForm = (data) => {
    setTitle(data.title || '')
    setDescription(data.description || '')
    setPriority(data.priority || 'MEDIUM')
    setDueDate(data.dueDate || '')
    setAssigneeId(data.assigneeId ? String(data.assigneeId) : '')
  }

  const statusLabel = (status) => {
    const col = columns.find((item) => item.status === status)
    return col?.title || STATUS_LABELS[status] || status
  }

  useEffect(() => {
    let active = true
    Promise.all([
      api.get(`/tasks/${taskId}/details`),
      api.get(`/tasks/${taskId}/comments/all`),
      api.get(`/tasks/${taskId}/history`),
    ])
      .then(([taskData, commentsData, historyData]) => {
        if (!active) {
          return
        }
        setTask(taskData)
        syncForm(taskData)
        setComments(commentsData)
        setHistory(historyData)
        setLoadError(null)
      })
      .catch((err) => {
        if (active) {
          setLoadError(err)
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false)
        }
      })
    return () => {
      active = false
    }
  }, [taskId, reloadKey])

  const handleRetryLoad = () => {
    setLoading(true)
    setLoadError(null)
    setReloadKey((prev) => prev + 1)
  }

  const refreshHistory = async () => {
    try {
      const historyData = await api.get(`/tasks/${taskId}/history`)
      setHistory(historyData)
    } catch {
      // Daca doar reimprospatarea istoricului esueaza, nu stricam operatia reusita
    }
  }

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !confirmDeleteOpen && !saving && !transitioning && !commenting) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose, confirmDeleteOpen, saving, transitioning, commenting])

  const isAssignee = Boolean(task && task.assigneeId !== null && task.assigneeId === currentUser?.id)
  const isOwner = Boolean(task && (task.createdById === currentUser?.id || isAssignee))
  const canEdit = Boolean(isManager || isOwner)
  const canClaim = Boolean(task && !canEdit && task.assigneeId === null)
  const canChangeAssignee = Boolean(isManager || (isAssignee && task?.status === 'TODO') || (isOwner && task?.assigneeId === null))
  const allowedTransitions = task
    ? getAllowedTransitions({ status: task.status, isManager, isAssignee })
    : []

  const isDirty = Boolean(task && (
    title.trim() !== (task.title || '')
    || (description.trim() || null) !== (task.description || null)
    || priority !== (task.priority || 'MEDIUM')
    || (dueDate || null) !== (task.dueDate || null)
    || (canChangeAssignee && (assigneeId ? Number(assigneeId) : null) !== (task.assigneeId ?? null))
  ))

  // Daca sarcina se schimba live si utilizatorul NU editeaza, actualizam automat.
  // Daca are modificari nesalvate, NU ii suprascriem textul (aratam un banner).
  const hasNewerLiveTask = Boolean(
    liveTask && task && liveTask.id === task.id && liveTask.version > task.version
  )

  useEffect(() => {
    if (!hasNewerLiveTask || isDirty || conflict) {
      return
    }
    const timer = setTimeout(() => {
      setTask(liveTask)
      syncForm(liveTask)
    }, 0)
    return () => clearTimeout(timer)
  }, [hasNewerLiveTask, isDirty, conflict, liveTask])

  const buildLocalDraft = () => ({
    title: title.trim(),
    description: description.trim() || null,
    priority,
    dueDate: dueDate || null,
    assigneeId: assigneeId ? Number(assigneeId) : null,
  })

  const buildDiffPayload = (baseTask, draft) => {
    const payload = { version: baseTask.version }
    if (draft.title !== baseTask.title) {
      payload.title = draft.title
    }
    if (draft.description !== (baseTask.description || null)) {
      payload.description = draft.description
    }
    if (draft.priority !== baseTask.priority) {
      payload.priority = draft.priority
    }
    if (draft.dueDate !== (baseTask.dueDate || null)) {
      payload.dueDate = draft.dueDate
    }
    if (canChangeAssignee && draft.assigneeId !== (baseTask.assigneeId ?? null)) {
      payload.assigneeId = draft.assigneeId
    }
    return payload
  }

  const applyServerTask = async (serverTask, message = '') => {
    setTask(serverTask)
    syncForm(serverTask)
    setConflict(null)
    setTransitionConflictTask(null)
    setSaveError(null)
    setTransitionError(null)
    if (message) {
      setSaveMessage(message)
    }
    onTaskUpdated(serverTask)
    await refreshHistory()
  }

  const handleSave = async (event) => {
    event.preventDefault()
    if (!task) {
      return
    }

    const draft = buildLocalDraft()
    if (!draft.title) {
      setSaveError({ message: 'Titlul este obligatoriu.' })
      return
    }

    const payload = buildDiffPayload(task, draft)
    if (Object.keys(payload).length === 1) {
      setSaveMessage('Nu există modificări de salvat.')
      setSaveError(null)
      return
    }

    setSaving(true)
    setSaveError(null)
    setSaveMessage('')
    try {
      const updated = await api.patch(`/tasks/${task.id}/update`, payload)
      setConflict(null)
      setTask(updated)
      syncForm(updated)
      setSaveMessage('Modificările au fost salvate.')
      onTaskUpdated(updated)
      await refreshHistory()
    } catch (err) {
      if (err.status === 409 && err.code === 'VERSION_CONFLICT' && err.details?.task) {
        setConflict({ serverTask: err.details.task, localDraft: draft })
      } else {
        setSaveError(err)
      }
    } finally {
      setSaving(false)
    }
  }

  const handleKeepMine = async () => {
    if (!conflict) {
      return
    }
    const { serverTask, localDraft } = conflict
    const payload = buildDiffPayload(serverTask, localDraft)

    if (Object.keys(payload).length === 1) {
      await applyServerTask(serverTask, 'Modificările tale coincideau cu versiunea nouă.')
      return
    }

    setSaving(true)
    setSaveError(null)
    setSaveMessage('')
    try {
      const updated = await api.patch(`/tasks/${serverTask.id}/update`, payload)
      await applyServerTask(updated, 'Modificările tale au fost salvate peste noua versiune.')
    } catch (err) {
      if (err.status === 409 && err.code === 'VERSION_CONFLICT' && err.details?.task) {
        setConflict({ serverTask: err.details.task, localDraft })
      } else {
        setSaveError(err)
      }
    } finally {
      setSaving(false)
    }
  }

  const handleClaim = async () => {
    if (!task) {
      return
    }
    setSaving(true)
    setSaveError(null)
    setSaveMessage('')
    try {
      const updated = await api.patch(`/tasks/${task.id}/update`, {
        version: task.version,
        assigneeId: currentUser.id,
      })
      setTask(updated)
      syncForm(updated)
      setSaveMessage('Sarcina ți-a fost asignată.')
      onTaskUpdated(updated)
      await refreshHistory()
    } catch (err) {
      setSaveError(err)
    } finally {
      setSaving(false)
    }
  }

  const executeTransition = async (rule, reasonText) => {
    if (!task) {
      return
    }
    setTransitioning(true)
    setTransitionError(null)
    try {
      const body = { status: rule.to, version: task.version }
      if (rule.requiresReason) {
        body.reason = reasonText.trim()
      }
      const updated = await api.post(`/tasks/${task.id}/change-status`, body)
      setTask(updated)
      if (!isDirty) {
        syncForm(updated)
      }
      setPendingTransition(null)
      setTransitionConflictTask(null)
      setReason('')
      onTaskUpdated(updated)
      await refreshHistory()
    } catch (err) {
      if (err.status === 409 && err.code === 'VERSION_CONFLICT' && err.details?.task) {
        setTransitionConflictTask(err.details.task)
      }
      setTransitionError(err)
    } finally {
      setTransitioning(false)
    }
  }

  const handleTransitionClick = (rule) => {
    setTransitionError(null)
    if (rule.requiresReason) {
      setPendingTransition(rule)
      setReason('')
      return
    }
    executeTransition(rule, '')
  }

  const handleReasonSubmit = async (event) => {
    event.preventDefault()
    if (!pendingTransition) {
      return
    }
    if (!reason.trim()) {
      setTransitionError({ message: 'Motivul este obligatoriu pentru această tranziție.' })
      return
    }
    await executeTransition(pendingTransition, reason)
  }

  const handleAddComment = async (event) => {
    event.preventDefault()
    const trimmed = commentBody.trim()
    if (!trimmed) {
      setCommentError({ message: 'Comentariul nu poate fi gol.' })
      return
    }

    setCommenting(true)
    setCommentError(null)
    try {
      const created = await api.post(`/tasks/${task.id}/comments/add`, { body: trimmed })
      setComments((prev) => [...prev, created])
      setCommentBody('')
      await refreshHistory()
    } catch (err) {
      setCommentError(err)
    } finally {
      setCommenting(false)
    }
  }

  const handleDeleteConfirm = async () => {
    await api.delete(`/tasks/${task.id}/delete`)
    onTaskDeleted(task)
  }

  const assignableOptions = isManager
    ? members
    : members.filter((member) => member.userId === currentUser?.id)

  return (
    <div
      className="dialog-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !confirmDeleteOpen && !saving && !transitioning && !commenting) {
          onClose()
        }
      }}
    >
      <div
        className="task-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-dialog-title"
      >
        <div className="task-dialog-header">
          <div className="task-dialog-heading">
            <h2 id="task-dialog-title">
              {task ? task.title : `Sarcina #${taskId}`}
            </h2>
            {task && (
              <div className="task-dialog-badges">
                <span className="task-status-badge">{statusLabel(task.status)}</span>
                <span className="task-meta-muted">v{task.version}</span>
                {task.creator && <span className="task-meta-muted">Creată de {task.creator.name}</span>}
              </div>
            )}
          </div>
          <button
            type="button"
            className="button"
            onClick={onClose}
            disabled={saving || transitioning || commenting}
            aria-label="Închide"
          >
            ×
          </button>
        </div>

        {loading && <Loading text="Se încarcă sarcina..." />}

        {!loading && loadError && (
          <ErrorMessage error={loadError} onRetry={handleRetryLoad} />
        )}

        {!loading && !loadError && task && (
          <div className="task-dialog-body">
            {hasNewerLiveTask && isDirty && !conflict && (
              <div className="task-live-banner" role="status">
                <span>
                  Sarcina a fost actualizată de altcineva (acum <strong>v{liveTask.version}</strong>).
                  Textul tău nesalvat nu a fost înlocuit.
                </span>
                <button
                  type="button"
                  className="button"
                  onClick={() => applyServerTask(liveTask, 'Ai încărcat versiunea nouă.')}
                >
                  Preia versiunea nouă
                </button>
              </div>
            )}

            {conflict && (
              <ConflictDialog
                serverTask={conflict.serverTask}
                localDraft={conflict.localDraft}
                members={members}
                busy={saving}
                onUseServer={() => applyServerTask(conflict.serverTask, 'Ai încărcat versiunea nouă.')}
                onKeepMine={handleKeepMine}
                onCancel={() => setConflict(null)}
              />
            )}

            {task.statusReason && (
              <div className="task-reason-banner" role="note">
                <strong>Motiv ({statusLabel(task.status)}):</strong> {task.statusReason}
              </div>
            )}

            <div className="task-dialog-grid">
              <div className="task-dialog-main">
                <section className="task-section" aria-label="Stare și tranziții">
                  <h3>Schimbă starea</h3>
                  <ErrorMessage error={transitionError} />

                  {transitionConflictTask && (
                    <div className="task-live-banner" role="status">
                      <span>Versiunea curentă de pe server este <strong>v{transitionConflictTask.version}</strong> ({statusLabel(transitionConflictTask.status)}).</span>
                      <button
                        type="button"
                        className="button"
                        onClick={() => applyServerTask(transitionConflictTask, 'Ai încărcat versiunea nouă.')}
                      >
                        Încarcă versiunea nouă
                      </button>
                    </div>
                  )}

                  {allowedTransitions.length === 0 ? (
                    <p className="task-empty-text">Nu există tranziții disponibile pentru rolul tău în această stare.</p>
                  ) : (
                    <div className="task-transitions">
                      {allowedTransitions.map((rule) => {
                        const missingAssignee = rule.requiresAssignee && !task.assigneeId
                        return (
                          <button
                            key={rule.to}
                            type="button"
                            className={`button ${pendingTransition?.to === rule.to ? 'button-primary' : ''}`}
                            disabled={transitioning || missingAssignee}
                            title={missingAssignee ? 'Asignează mai întâi un responsabil.' : undefined}
                            onClick={() => handleTransitionClick(rule)}
                          >
                            {rule.label}
                          </button>
                        )
                      })}
                    </div>
                  )}

                  {allowedTransitions.some((rule) => rule.requiresAssignee && !task.assigneeId) && (
                    <p className="task-hint">Pentru a porni sarcina, asignează mai întâi un responsabil.</p>
                  )}

                  {pendingTransition && (
                    <form className="task-reason-form" onSubmit={handleReasonSubmit}>
                      <label className="field">
                        Motiv pentru „{pendingTransition.label}”
                        <textarea
                          value={reason}
                          onChange={(event) => setReason(event.target.value)}
                          rows={2}
                          maxLength={500}
                          required
                          autoFocus
                          disabled={transitioning}
                          placeholder="Explică motivul"
                        />
                      </label>
                      <div className="task-inline-actions">
                        <button
                          type="button"
                          className="button"
                          onClick={() => {
                            setPendingTransition(null)
                            setReason('')
                            setTransitionError(null)
                          }}
                          disabled={transitioning}
                        >
                          Renunță
                        </button>
                        <button type="submit" className="button button-primary" disabled={transitioning}>
                          {transitioning ? 'Se aplică...' : `Confirmă: ${pendingTransition.label}`}
                        </button>
                      </div>
                    </form>
                  )}
                </section>

                <section className="task-section" aria-label="Detalii sarcină">
                  <h3>Detalii</h3>
                  <ErrorMessage error={saveError} />
                  {saveMessage && <p className="task-success" role="status">{saveMessage}</p>}

                  {canClaim && (
                    <div className="task-claim-row">
                      <p className="task-empty-text">Sarcina este liberă.</p>
                      <button type="button" className="button button-primary" onClick={handleClaim} disabled={saving}>
                        Preia sarcina
                      </button>
                    </div>
                  )}

                  <form className="task-edit-form" onSubmit={handleSave}>
                    <label className="field">
                      Titlu
                      <input
                        type="text"
                        value={title}
                        onChange={(event) => setTitle(event.target.value)}
                        maxLength={200}
                        required
                        disabled={!canEdit || saving}
                      />
                    </label>

                    <label className="field">
                      Descriere
                      <textarea
                        value={description}
                        onChange={(event) => setDescription(event.target.value)}
                        maxLength={5000}
                        rows={4}
                        disabled={!canEdit || saving}
                        placeholder="Fără descriere"
                      />
                    </label>

                    <div className="task-form-row">
                      <label className="field">
                        Prioritate
                        <select
                          value={priority}
                          onChange={(event) => setPriority(event.target.value)}
                          disabled={!canEdit || saving}
                        >
                          <option value="LOW">Scăzută</option>
                          <option value="MEDIUM">Medie</option>
                          <option value="HIGH">Ridicată</option>
                        </select>
                      </label>

                      <label className="field">
                        Termen-limită
                        <input
                          type="date"
                          value={dueDate}
                          onChange={(event) => setDueDate(event.target.value)}
                          disabled={!canEdit || saving}
                        />
                      </label>
                    </div>

                    {holiday && (
                      <p className="task-holiday-warning" role="note">
                        Atenție: termenul-limită cade într-o sărbătoare legală (<strong>{holiday.localName}</strong>).
                        Poți salva sarcina în continuare.
                      </p>
                    )}

                    <label className="field">
                      Responsabil
                      <select
                        value={assigneeId}
                        onChange={(event) => setAssigneeId(event.target.value)}
                        disabled={!canEdit || !canChangeAssignee || saving}
                      >
                        <option value="">Neasignată</option>
                        {!isManager && task.assignee && task.assignee.id !== currentUser?.id && (
                          <option value={task.assignee.id}>{task.assignee.name} ({task.assignee.email})</option>
                        )}
                        {assignableOptions.map((member) => (
                          <option key={member.userId} value={member.userId}>
                            {member.name} ({member.email})
                          </option>
                        ))}
                      </select>
                    </label>

                    <div className="task-edit-actions">
                      {isManager && (
                        <button
                          type="button"
                          className="button button-danger"
                          onClick={() => setConfirmDeleteOpen(true)}
                          disabled={saving || transitioning}
                        >
                          Șterge sarcina
                        </button>
                      )}
                      {canEdit && (
                        <button type="submit" className="button button-primary" disabled={saving}>
                          {saving ? 'Se salvează...' : 'Salvează'}
                        </button>
                      )}
                    </div>
                  </form>
                </section>
              </div>

              <div className="task-dialog-side">
                <section className="task-section" aria-label="Comentarii">
                  <h3>Comentarii ({comments.length})</h3>
                  <ErrorMessage error={commentError} />

                  <div className="task-comments-list">
                    {comments.length === 0 ? (
                      <p className="task-empty-text">Niciun comentariu încă.</p>
                    ) : (
                      comments.map((comment) => (
                        <article key={comment.id} className="task-comment">
                          <header className="task-comment-meta">
                            <strong>{comment.author?.name || 'Utilizator'}</strong>
                            <span>{formatDateTime(comment.createdAt)}</span>
                          </header>
                          <p className="task-comment-body">{comment.body}</p>
                        </article>
                      ))
                    )}
                  </div>

                  <form className="task-comment-form" onSubmit={handleAddComment}>
                    <label className="field">
                      Comentariu nou
                      <textarea
                        value={commentBody}
                        onChange={(event) => setCommentBody(event.target.value)}
                        rows={2}
                        maxLength={2000}
                        disabled={commenting}
                        placeholder="Scrie un comentariu..."
                      />
                    </label>
                    <button type="submit" className="button" disabled={commenting}>
                      {commenting ? 'Se trimite...' : 'Adaugă comentariu'}
                    </button>
                  </form>
                </section>

                <section className="task-section" aria-label="Istoric">
                  <h3>Istoric ({history.length})</h3>
                  {history.length === 0 ? (
                    <p className="task-empty-text">Niciun eveniment înregistrat.</p>
                  ) : (
                    <ol className="task-history-list">
                      {history.map((event) => (
                        <li key={event.id} className="task-history-item">
                          <div className="task-history-meta">
                            <strong>{event.actor?.name || 'Utilizator'}</strong>
                            <span>{formatDateTime(event.createdAt)}</span>
                          </div>
                          <p>{describeEvent(event, statusLabel)}</p>
                        </li>
                      ))}
                    </ol>
                  )}
                </section>
              </div>
            </div>
          </div>
        )}
      </div>

      {confirmDeleteOpen && task && (
        <ConfirmDialog
          title="Ștergi sarcina?"
          confirmLabel="Șterge"
          onConfirm={handleDeleteConfirm}
          onClose={() => setConfirmDeleteOpen(false)}
        >
          Sarcina „{task.title}” și comentariile ei vor fi șterse definitiv. Istoricul rămâne în proiect.
        </ConfirmDialog>
      )}
    </div>
  )
}

export default TaskDialog
