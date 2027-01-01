import './ConflictDialog.css'

const PRIORITY_LABELS = {
  LOW: 'Scăzută',
  MEDIUM: 'Medie',
  HIGH: 'Ridicată',
}

const formatDate = (isoDate) => {
  if (!isoDate) {
    return 'Fără termen'
  }
  const [year, month, day] = isoDate.split('-')
  return day && month && year ? `${day}.${month}.${year}` : isoDate
}

const formatAssignee = (id, members, fallbackUser) => {
  if (!id) {
    return 'Neasignată'
  }
  const found = members.find((member) => Number(member.userId) === Number(id))
  if (found) {
    return found.name
  }
  if (fallbackUser && Number(fallbackUser.id) === Number(id)) {
    return fallbackUser.name
  }
  return `Utilizator #${id}`
}

const buildRows = (serverTask, localDraft, members) => [
  {
    key: 'title',
    label: 'Titlu',
    server: serverTask.title || '',
    local: localDraft.title || '',
  },
  {
    key: 'description',
    label: 'Descriere',
    server: serverTask.description || '—',
    local: localDraft.description || '—',
  },
  {
    key: 'priority',
    label: 'Prioritate',
    server: PRIORITY_LABELS[serverTask.priority] || serverTask.priority,
    local: PRIORITY_LABELS[localDraft.priority] || localDraft.priority,
  },
  {
    key: 'dueDate',
    label: 'Termen-limită',
    server: formatDate(serverTask.dueDate),
    local: formatDate(localDraft.dueDate),
  },
  {
    key: 'assigneeId',
    label: 'Responsabil',
    server: formatAssignee(serverTask.assigneeId, members, serverTask.assignee),
    local: formatAssignee(localDraft.assigneeId, members, serverTask.assignee),
  },
]

// Afiseaza alaturat versiunea noua de la server si modificarile locale la conflict 409 (U3)
function ConflictDialog({ serverTask, localDraft, members, busy, onUseServer, onKeepMine, onCancel }) {
  const rows = buildRows(serverTask, localDraft, members)

  return (
    <section className="conflict-panel" role="alertdialog" aria-labelledby="conflict-panel-title">
      <div className="conflict-header">
        <h3 id="conflict-panel-title">Conflict de versiune (409)</h3>
        <p>
          Sarcina a fost modificată între timp de altcineva (acum este la <strong>v{serverTask.version}</strong>).
          Compară variantele și alege ce păstrezi. Textul scris de tine nu a fost pierdut.
        </p>
      </div>

      <div className="conflict-grid">
        <div className="conflict-column">
          <h4>Versiunea nouă (server, v{serverTask.version})</h4>
          <dl className="conflict-list">
            {rows.map((row) => {
              const differs = row.server !== row.local
              return (
                <div key={`server-${row.key}`} className={`conflict-row ${differs ? 'conflict-diff' : ''}`}>
                  <dt>{row.label}</dt>
                  <dd>{row.server}</dd>
                </div>
              )
            })}
          </dl>
        </div>

        <div className="conflict-column">
          <h4>Modificările tale</h4>
          <dl className="conflict-list">
            {rows.map((row) => {
              const differs = row.server !== row.local
              return (
                <div key={`local-${row.key}`} className={`conflict-row ${differs ? 'conflict-diff' : ''}`}>
                  <dt>{row.label}</dt>
                  <dd>{row.local}</dd>
                </div>
              )
            })}
          </dl>
        </div>
      </div>

      <div className="conflict-actions">
        <button type="button" className="button" onClick={onCancel} disabled={busy}>
          Înapoi la editare
        </button>
        <button type="button" className="button" onClick={onUseServer} disabled={busy}>
          Folosește versiunea nouă
        </button>
        <button type="button" className="button button-primary" onClick={onKeepMine} disabled={busy}>
          {busy ? 'Se salvează...' : `Salvează modificările mele (v${serverTask.version})`}
        </button>
      </div>
    </section>
  )
}

export default ConflictDialog
