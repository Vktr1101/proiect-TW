import { describe, expect, it } from 'vitest';
import { TASK_STATUSES } from '../models/task.js';
import { TRANSITIONS, evaluateTransition } from '../config/transitions.js';

const allPairs = TASK_STATUSES.flatMap((from) => (
    TASK_STATUSES.map((to) => [from, to])
));

const allowedSet = new Set(TRANSITIONS.map((t) => `${t.from}->${t.to}`));

describe('tabel de tranzitii STA (unitate)', () => {
    it('contine exact cele 8 tranzitii permise', () => {
        expect(TRANSITIONS).toHaveLength(8);
    });

    it.each(allPairs)('MANAGER: %s -> %s', (from, to) => {
        const res = evaluateTransition({
            from,
            to,
            isManager: true,
            isAssignee: false,
            assigneeId: 10,
            reason: 'Motiv valid'
        });

        if (allowedSet.has(`${from}->${to}`)) {
            expect(res.ok).toBe(true);
        } else {
            expect(res).toMatchObject({ ok: false, status: 422, code: 'INVALID_TRANSITION' });
        }
    });

    it.each(allPairs)('ASSIGNEE (nu manager): %s -> %s', (from, to) => {
        const rule = TRANSITIONS.find((t) => t.from === from && t.to === to);
        const res = evaluateTransition({
            from,
            to,
            isManager: false,
            isAssignee: true,
            assigneeId: 10,
            reason: 'Motiv valid'
        });

        if (!rule) {
            expect(res).toMatchObject({ ok: false, status: 422, code: 'INVALID_TRANSITION' });
        } else if (rule.allowAssignee) {
            expect(res.ok).toBe(true);
        } else {
            expect(res).toMatchObject({ ok: false, status: 403, code: 'FORBIDDEN' });
        }
    });

    it.each(allPairs)('MEMBER neasignat: %s -> %s', (from, to) => {
        const rule = TRANSITIONS.find((t) => t.from === from && t.to === to);
        const res = evaluateTransition({
            from,
            to,
            isManager: false,
            isAssignee: false,
            assigneeId: 10,
            reason: 'Motiv valid'
        });

        if (!rule) {
            expect(res).toMatchObject({ ok: false, status: 422, code: 'INVALID_TRANSITION' });
        } else {
            expect(res).toMatchObject({ ok: false, status: 403, code: 'FORBIDDEN' });
        }
    });

    it('cere responsabil la TODO -> IN_PROGRESS', () => {
        const res = evaluateTransition({
            from: 'TODO',
            to: 'IN_PROGRESS',
            isManager: true,
            isAssignee: false,
            assigneeId: null
        });
        expect(res).toMatchObject({ ok: false, status: 422, code: 'ASSIGNEE_REQUIRED' });
    });

    it.each([
        ['IN_PROGRESS', 'BLOCKED'],
        ['IN_REVIEW', 'IN_PROGRESS'],
        ['DONE', 'IN_PROGRESS']
    ])('cere motiv obligatoriu pentru %s -> %s', (from, to) => {
        for (const reason of [undefined, null, '', '   ']) {
            const res = evaluateTransition({
                from,
                to,
                isManager: true,
                isAssignee: true,
                assigneeId: 10,
                reason
            });
            expect(res).toMatchObject({ ok: false, status: 400, code: 'REASON_REQUIRED' });
        }
    });
});
