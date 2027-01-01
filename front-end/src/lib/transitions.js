// Oglinda tabelului din back-end/config/transitions.js, folosita doar pentru butoanele din UI.
// Serverul verifica mereu regulile la fiecare cerere.
export const TRANSITIONS = [
  { from: 'TODO', to: 'IN_PROGRESS', allowAssignee: true, requiresAssignee: true, requiresReason: false, label: 'Începe lucrul' },
  { from: 'IN_PROGRESS', to: 'TODO', allowAssignee: true, requiresAssignee: false, requiresReason: false, label: 'Mută în De făcut' },
  { from: 'IN_PROGRESS', to: 'BLOCKED', allowAssignee: true, requiresAssignee: false, requiresReason: true, label: 'Blochează' },
  { from: 'BLOCKED', to: 'IN_PROGRESS', allowAssignee: true, requiresAssignee: false, requiresReason: false, label: 'Reia lucrul' },
  { from: 'IN_PROGRESS', to: 'IN_REVIEW', allowAssignee: true, requiresAssignee: false, requiresReason: false, label: 'Trimite la verificare' },
  { from: 'IN_REVIEW', to: 'IN_PROGRESS', allowAssignee: false, requiresAssignee: false, requiresReason: true, label: 'Respinge' },
  { from: 'IN_REVIEW', to: 'DONE', allowAssignee: false, requiresAssignee: false, requiresReason: false, label: 'Aprobă (Gata)' },
  { from: 'DONE', to: 'IN_PROGRESS', allowAssignee: false, requiresAssignee: false, requiresReason: true, label: 'Redeschide' },
]

export const STATUS_LABELS = {
  TODO: 'De făcut',
  IN_PROGRESS: 'În lucru',
  BLOCKED: 'Blocat',
  IN_REVIEW: 'În verificare',
  DONE: 'Gata',
}

export const getAllowedTransitions = ({ status, isManager, isAssignee }) => (
  TRANSITIONS.filter((rule) => (
    rule.from === status && (isManager || (rule.allowAssignee && isAssignee))
  ))
)
