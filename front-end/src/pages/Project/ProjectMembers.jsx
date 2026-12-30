import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import ConfirmDialog from '../../components/ConfirmDialog/ConfirmDialog.jsx'
import ErrorMessage from '../../components/ErrorMessage.jsx'
import { useAction } from '../../hooks/useAction.js'
import { useUser } from '../../hooks/useUser.js'
import { api } from '../../lib/api.js'
import { ROLE_LABELS } from '../../lib/roles.js'

const roleOptions = Object.entries(ROLE_LABELS).map(([role, label]) => (
  <option key={role} value={role}>{label}</option>
))

function AddMemberForm({ projectId, onChanged }) {
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('MEMBER')
  const { run, busy, error } = useAction()

  const handleSubmit = async (event) => {
    event.preventDefault()
    const added = await run(async () => {
      await api.post(`/projects/${projectId}/members/add`, { email, role })
      await onChanged()
    })
    if (added) {
      setEmail('')
      setRole('MEMBER')
    }
  }

  return (
    <form className="form" onSubmit={handleSubmit}>
      <div className="member-fields">
        <label className="field">
          Emailul persoanei
          <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        </label>
        <label className="field">
          Rol
          <select value={role} onChange={(event) => setRole(event.target.value)}>{roleOptions}</select>
        </label>
        <button type="submit" className="button button-primary" disabled={busy}>Adauga</button>
      </div>
      <ErrorMessage error={error} />
    </form>
  )
}

function ProjectMembers({ projectId, members, isManager, onChanged }) {
  const navigate = useNavigate()
  const { user } = useUser()
  // Fereastra deschisa: { type: 'remove' | 'demote', member }
  const [open, setOpen] = useState(null)
  const { run, busy, error } = useAction()
  const isMe = (member) => member.userId === user.id

  const changeRole = async (member, role) => {
    await api.patch(`/projects/${projectId}/members/${member.userId}/change-role`, { role })
    await onChanged()
  }

  const handleRoleChange = (member, role) => {
    // Daca renunt la rolul de manager, nu mi-l pot da singur inapoi
    if (isMe(member)) {
      setOpen({ type: 'demote', member })
    } else {
      run(() => changeRole(member, role))
    }
  }

  const removeMember = async (member) => {
    try {
      await api.delete(`/projects/${projectId}/members/${member.userId}/remove`)
    } catch (err) {
      if (err.code === 'MEMBER_HAS_TASKS') {
        err.message += ` Sarcini neterminate: ${err.details.unfinishedTasks}.`
      }
      throw err
    }
    if (isMe(member)) {
      navigate('/projects', { replace: true })
    } else {
      await onChanged()
    }
  }

  return (
    <section>
      <div className="heading">
        <h2>Membri ({members.length})</h2>
      </div>

      {isManager && <AddMemberForm projectId={projectId} onChanged={onChanged} />}
      <ErrorMessage error={error} />

      <ul className="project-rows">
        {members.map((member) => (
          <li key={member.userId} className="project-row">
            <div>
              <strong className="member-name">{member.name}</strong>{isMe(member) && ' (tu)'}
              <br />
              {member.email}
            </div>
            {isManager ? (
              <div className="actions">
                <label className="field">
                  <select
                    aria-label={`Rolul pentru ${member.name}`}
                    value={member.role}
                    onChange={(event) => handleRoleChange(member, event.target.value)}
                    disabled={busy}
                  >
                    {roleOptions}
                  </select>
                </label>
                <button type="button" className="button button-danger" onClick={() => setOpen({ type: 'remove', member })}>Scoate</button>
              </div>
            ) : (
              <span>{ROLE_LABELS[member.role]}</span>
            )}
          </li>
        ))}
      </ul>

      {open?.type === 'demote' && (
        <ConfirmDialog
          title="Renunti la rolul de manager?"
          confirmLabel="Renunt la rol"
          onConfirm={() => changeRole(open.member, 'MEMBER')}
          onClose={() => setOpen(null)}
        >
          Nu vei mai putea gestiona proiectul. Doar un alt manager iti poate da rolul inapoi.
        </ConfirmDialog>
      )}
      {open?.type === 'remove' && (
        <ConfirmDialog
          title={isMe(open.member) ? 'Parasesti proiectul?' : `Scoti din proiect: ${open.member.name}?`}
          confirmLabel={isMe(open.member) ? 'Parasesc proiectul' : 'Scoate din proiect'}
          onConfirm={() => removeMember(open.member)}
          onClose={() => setOpen(null)}
        >
          Accesul la proiect se pierde imediat. Comentariile si istoricul raman.
        </ConfirmDialog>
      )}
    </section>
  )
}

export default ProjectMembers
