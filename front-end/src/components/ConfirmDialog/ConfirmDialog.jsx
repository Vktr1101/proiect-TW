import { useEffect, useRef } from 'react'
import { useAction } from '../../hooks/useAction.js'
import ErrorMessage from '../ErrorMessage.jsx'
import './ConfirmDialog.css'

// Intreaba inainte de o actiune importanta; daca serverul o refuza, motivul apare tot aici
function ConfirmDialog({ title, children, confirmLabel, onConfirm, onClose }) {
  const dialogRef = useRef(null)
  const { run, busy, error } = useAction()

  // showModal blocheaza restul paginii si tine focusul in fereastra
  useEffect(() => {
    const dialog = dialogRef.current
    dialog.showModal()
    return () => dialog.close()
  }, [])

  // Tasta Escape
  const handleCancel = (event) => {
    event.preventDefault()
    if (!busy) {
      onClose()
    }
  }

  const handleConfirm = async () => {
    if (await run(onConfirm)) {
      onClose()
    }
  }

  return (
    <dialog ref={dialogRef} className="confirm-dialog" aria-labelledby="confirm-title" onCancel={handleCancel}>
      <h2 id="confirm-title">{title}</h2>
      <p>{children}</p>
      <ErrorMessage error={error} />
      <div className="confirm-actions">
        <button type="button" className="button" onClick={onClose} disabled={busy}>Renunta</button>
        <button type="button" className="button button-danger" onClick={handleConfirm} disabled={busy}>
          {confirmLabel}
        </button>
      </div>
    </dialog>
  )
}

export default ConfirmDialog
