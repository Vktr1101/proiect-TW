import './TaskCard.css'

const PRIORITY_LABELS = {
  LOW: 'Scăzută',
  MEDIUM: 'Medie',
  HIGH: 'Ridicată',
}

const formatDate = (isoDate) => {
  if (!isoDate) {
    return null
  }
  const [year, month, day] = isoDate.split('-')
  return day && month && year ? `${day}.${month}.${year}` : isoDate
}

// Cartonasul unei sarcini pe panou; la click seteaza ?task=<id>
function TaskCard({ task, onSelect }) {
  const priorityLabel = PRIORITY_LABELS[task.priority] || task.priority
  const priorityClass = `task-priority task-priority-${(task.priority || '').toLowerCase()}`
  const dueDate = formatDate(task.dueDate)
  const assigneeName = task.assignee?.name || 'Neasignată'

  return (
    <button
      type="button"
      className="task-card"
      onClick={() => onSelect?.(task)}
    >
      <span className="task-card-title">{task.title}</span>
      <span className="task-card-meta">
        <span className={priorityClass}>{priorityLabel}</span>
        {dueDate && <span className="task-card-date">Termen: {dueDate}</span>}
      </span>
      <span className="task-card-assignee">{assigneeName}</span>
    </button>
  )
}

export default TaskCard
