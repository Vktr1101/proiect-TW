// Tabel unic cu toate tranzitiile permise pentru o sarcina (STA).
// Orice pereche (from, to) absenta din tabel este respinsa cu 422.
export const TRANSITIONS = [
    { from: 'TODO', to: 'IN_PROGRESS', allowAssignee: true, requiresAssignee: true, requiresReason: false },
    { from: 'IN_PROGRESS', to: 'TODO', allowAssignee: true, requiresAssignee: false, requiresReason: false },
    { from: 'IN_PROGRESS', to: 'BLOCKED', allowAssignee: true, requiresAssignee: false, requiresReason: true },
    { from: 'BLOCKED', to: 'IN_PROGRESS', allowAssignee: true, requiresAssignee: false, requiresReason: false },
    { from: 'IN_PROGRESS', to: 'IN_REVIEW', allowAssignee: true, requiresAssignee: false, requiresReason: false },
    { from: 'IN_REVIEW', to: 'IN_PROGRESS', allowAssignee: false, requiresAssignee: false, requiresReason: true },
    { from: 'IN_REVIEW', to: 'DONE', allowAssignee: false, requiresAssignee: false, requiresReason: false },
    { from: 'DONE', to: 'IN_PROGRESS', allowAssignee: false, requiresAssignee: false, requiresReason: true }
];

const transitionMap = new Map(
    TRANSITIONS.map((rule) => [`${rule.from}->${rule.to}`, rule])
);

export const findTransition = (from, to) => transitionMap.get(`${from}->${to}`) || null;

export const evaluateTransition = ({ from, to, isManager, isAssignee, assigneeId, reason }) => {
    const rule = findTransition(from, to);
    if (!rule) {
        return {
            ok: false,
            status: 422,
            code: 'INVALID_TRANSITION',
            message: `Tranzitia din ${from} in ${to} nu este permisa!`
        };
    }

    if (!isManager && !(rule.allowAssignee && isAssignee)) {
        return {
            ok: false,
            status: 403,
            code: 'FORBIDDEN',
            message: 'Nu ai dreptul sa efectuezi aceasta tranzitie!'
        };
    }

    if (rule.requiresAssignee && !assigneeId) {
        return {
            ok: false,
            status: 422,
            code: 'ASSIGNEE_REQUIRED',
            message: 'O sarcina pornita trebuie sa aiba responsabil!'
        };
    }

    const cleanReason = typeof reason === 'string' ? reason.trim() : '';
    if (rule.requiresReason && !cleanReason) {
        return {
            ok: false,
            status: 400,
            code: 'REASON_REQUIRED',
            message: 'Motivul este obligatoriu pentru aceasta tranzitie!'
        };
    }

    return { ok: true, rule, reason: cleanReason || null };
};
