import { beforeEach, describe, expect, it } from 'vitest';
import { ActivityEvent, ProjectMember, Task } from '../models/index.js';
import { anonymous, as, createUser, resetDb } from './helpers.js';

let ana, dan, mia, ion, projectId, boardId, otherProjectId, otherBoardId, task;

beforeEach(async () => {
    await resetDb();
    [ana, dan, mia, ion] = [
        await createUser('Ana'),
        await createUser('Dan'),
        await createUser('Mia'),
        await createUser('Ion')
    ];
    projectId = (await as(ana).post('/projects/create', { name: 'Proiect' })).body.id;
    await as(ana).post(`/projects/${projectId}/members/add`, { email: dan.email });
    await as(ana).post(`/projects/${projectId}/members/add`, { email: mia.email });
    boardId = (await as(ana).post(`/projects/${projectId}/boards/create`, { name: 'Dezvoltare' })).body.id;

    otherProjectId = (await as(ion).post('/projects/create', { name: 'Strain' })).body.id;
    otherBoardId = (await as(ion).post(`/projects/${otherProjectId}/boards/create`, { name: 'Altu' })).body.id;

    task = (await as(ana).post(`/boards/${boardId}/tasks/create`, {
        title: 'Prima sarcina',
        description: 'Detalii importante',
        priority: 'HIGH',
        dueDate: '2026-12-31',
        assigneeId: dan.id
    })).body;
});

describe('sarcini', () => {
    it('cere autentificare', async () => {
        expect((await anonymous().get(`/api/projects/${projectId}/tasks/all`)).status).toBe(401);
        expect((await anonymous().post(`/api/boards/${boardId}/tasks/create`, { title: 'X' })).status).toBe(401);
        expect((await anonymous().get(`/api/tasks/${task.id}/details`)).status).toBe(401);
    });

    it('crearea salveaza sarcina cu versiunea 1, TODO si scrie in istoric', async () => {
        expect(task).toMatchObject({
            boardId,
            title: 'Prima sarcina',
            status: 'TODO',
            priority: 'HIGH',
            dueDate: '2026-12-31',
            assigneeId: dan.id,
            createdById: ana.id,
            version: 1
        });
        expect(task.assignee).not.toHaveProperty('googleSub');
        expect(await ActivityEvent.count({ where: { projectId, taskId: task.id, type: 'TASK_CREATED' } })).toBe(1);
    });

    it('un MEMBER poate crea o sarcina neasignata sau pentru el, dar nu pentru alt membru', async () => {
        const own = await as(dan).post(`/boards/${boardId}/tasks/create`, { title: 'A mea', assigneeId: dan.id });
        expect(own.status).toBe(201);

        const free = await as(dan).post(`/boards/${boardId}/tasks/create`, { title: 'Libera' });
        expect(free.status).toBe(201);
        expect(free.body.assigneeId).toBeNull();

        const forOther = await as(dan).post(`/boards/${boardId}/tasks/create`, { title: 'Altuia', assigneeId: mia.id });
        expect(forOther.status).toBe(403);
        expect(forOther.body.error.code).toBe('FORBIDDEN');
    });

    it('respinge responsabilul care nu este membru al proiectului', async () => {
        const res = await as(ana).post(`/boards/${boardId}/tasks/create`, { title: 'X', assigneeId: ion.id });
        expect(res.status).toBe(422);
        expect(res.body.error.code).toBe('INVALID_ASSIGNEE');
    });

    it.each([
        ['titlu lipsa', {}],
        ['titlu gol', { title: '   ' }],
        ['emoji in titlu', { title: 'Task 😀' }],
        ['emoji in descriere', { title: 'Ok', description: 'Salut 😀' }],
        ['prioritate invalida', { title: 'Ok', priority: 'URGENT' }],
        ['data invalida', { title: 'Ok', dueDate: '2026-02-30' }],
        ['camp status la creare', { title: 'Ok', status: 'DONE' }]
    ])('respinge la creare: %s', async (_, body) => {
        const res = await as(ana).post(`/boards/${boardId}/tasks/create`, body);
        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
        expect(await Task.count()).toBe(1);
    });

    it('un nemembru primeste 404 la listare, creare, detalii, editare si stergere', async () => {
        const responses = [
            await as(ion).get(`/projects/${projectId}/tasks/all`),
            await as(ion).post(`/boards/${boardId}/tasks/create`, { title: 'Furat' }),
            await as(ion).get(`/tasks/${task.id}/details`),
            await as(ion).patch(`/tasks/${task.id}/update`, { version: 1, title: 'Furat' }),
            await as(ion).delete(`/tasks/${task.id}/delete`)
        ];
        expect(responses.map((r) => r.status)).toEqual([404, 404, 404, 404, 404]);
        expect(await Task.count()).toBe(1);
    });

    it('filtreaza, sorteaza si pagineaza fara scurgeri intre proiecte', async () => {
        await as(ana).post(`/boards/${boardId}/tasks/create`, { title: 'Alfa raport', priority: 'LOW', dueDate: '2026-12-10' });
        await as(ana).post(`/boards/${boardId}/tasks/create`, { title: 'Beta 100% gata', priority: 'MEDIUM', assigneeId: mia.id });
        await as(ion).post(`/boards/${otherBoardId}/tasks/create`, { title: 'Alfa strain' });

        const all = await as(dan).get(`/projects/${projectId}/tasks/all?sort=title&order=asc&page=1&limit=2`);
        expect(all.status).toBe(200);
        expect(all.body.pagination).toEqual({ page: 1, limit: 2, total: 3, totalPages: 2 });
        expect(all.body.items.map((t) => t.title)).toEqual(['Alfa raport', 'Beta 100% gata']);

        const unassigned = await as(dan).get(`/projects/${projectId}/tasks/all?assigneeId=unassigned`);
        expect(unassigned.body.items.map((t) => t.title)).toEqual(['Alfa raport']);

        const byDue = await as(dan).get(`/projects/${projectId}/tasks/all?dueBefore=2026-12-15`);
        expect(byDue.body.items.map((t) => t.title)).toEqual(['Alfa raport']);

        const searchEscaped = await as(dan).get(`/projects/${projectId}/tasks/all?q=${encodeURIComponent('100%')}`);
        expect(searchEscaped.body.items.map((t) => t.title)).toEqual(['Beta 100% gata']);

        const search = await as(dan).get(`/projects/${projectId}/tasks/all?q=Alfa`);
        expect(search.body.items.map((t) => t.title)).toEqual(['Alfa raport']);

        const foreignBoard = await as(dan).get(`/projects/${projectId}/tasks/all?boardId=${otherBoardId}`);
        expect(foreignBoard.body.items).toEqual([]);

        const badLimit = await as(dan).get(`/projects/${projectId}/tasks/all?limit=101`);
        expect(badLimit.status).toBe(400);
    });

    it('editarea respinge status si version lipsa', async () => {
        const withStatus = await as(ana).patch(`/tasks/${task.id}/update`, { version: 1, status: 'DONE' });
        expect(withStatus.status).toBe(400);
        expect(withStatus.body.error.code).toBe('VALIDATION_ERROR');

        const noVersion = await as(ana).patch(`/tasks/${task.id}/update`, { title: 'Nou' });
        expect(noVersion.status).toBe(400);

        const onlyVersion = await as(ana).patch(`/tasks/${task.id}/update`, { version: 1 });
        expect(onlyVersion.status).toBe(400);
    });

    it('doua editari simultane pe aceeasi versiune: una reuseste, una primeste 409 cu sarcina curenta', async () => {
        const responses = await Promise.all([
            as(ana).patch(`/tasks/${task.id}/update`, { version: 1, title: 'Ana' }),
            as(dan).patch(`/tasks/${task.id}/update`, { version: 1, title: 'Dan' })
        ]);
        const ok = responses.filter((r) => r.status === 200);
        const conflict = responses.filter((r) => r.status === 409);

        expect(ok).toHaveLength(1);
        expect(conflict).toHaveLength(1);
        expect(ok[0].body.version).toBe(2);
        expect(conflict[0].body.error.code).toBe('VERSION_CONFLICT');
        expect(conflict[0].body.error.details.task.version).toBe(2);
        expect(conflict[0].body.error.details.task.title).toBe(ok[0].body.title);
        expect(await ActivityEvent.count({ where: { taskId: task.id, type: 'TASK_UPDATED' } })).toBe(1);
    });

    it('permisiuni de editare: autor/responsabil/manager si asignarea unei sarcini libere', async () => {
        const free = (await as(ana).post(`/boards/${boardId}/tasks/create`, { title: 'Libera' })).body;

        // Mia nu este nici autor, nici responsabil
        expect((await as(mia).patch(`/tasks/${free.id}/update`, { version: 1, title: 'Furat' })).status).toBe(403);
        // Mia isi asigneaza sarcina libera
        const claimed = await as(mia).patch(`/tasks/${free.id}/update`, { version: 1, assigneeId: mia.id });
        expect(claimed.status).toBe(200);
        expect(claimed.body.assigneeId).toBe(mia.id);

        // Dan nu poate fura sarcina Miei sau asigna altuia
        expect((await as(dan).patch(`/tasks/${free.id}/update`, { version: 2, assigneeId: dan.id })).status).toBe(403);
        expect((await as(mia).patch(`/tasks/${free.id}/update`, { version: 2, assigneeId: dan.id })).status).toBe(403);

        // Mia se poate dezasigna cat timp sarcina e TODO
        const unassigned = await as(mia).patch(`/tasks/${free.id}/update`, { version: 2, assigneeId: null });
        expect(unassigned.status).toBe(200);
        expect(unassigned.body.assigneeId).toBeNull();

        // Nicio schimbare reala nu creste versiunea si nu scrie in istoric
        const noChange = await as(ana).patch(`/tasks/${task.id}/update`, { version: 1, title: 'Prima sarcina' });
        expect(noChange.status).toBe(200);
        expect(noChange.body.version).toBe(1);
        expect(await ActivityEvent.count({ where: { taskId: task.id, type: 'TASK_UPDATED' } })).toBe(0);
    });

    it('o sarcina pornita nu poate ramane fara responsabil', async () => {
        await Task.update({ status: 'IN_PROGRESS' }, { where: { id: task.id } });
        const res = await as(ana).patch(`/tasks/${task.id}/update`, { version: 1, assigneeId: null });
        expect(res.status).toBe(422);
        expect(res.body.error.code).toBe('ASSIGNEE_REQUIRED');
        expect((await Task.findByPk(task.id)).assigneeId).toBe(dan.id);
    });

    it.each([
        ['editare', async () => {
            const free = (await as(ana).post(`/boards/${boardId}/tasks/create`, { title: 'Libera' })).body;
            return () => as(ana).patch(`/tasks/${free.id}/update`, { version: 1, assigneeId: mia.id });
        }],
        ['creare', async () => () => (
            as(ana).post(`/boards/${boardId}/tasks/create`, { title: 'Noua', assigneeId: mia.id })
        )]
    ])('un membru scos in timp ce primeste o sarcina nu ramane responsabil (I3): %s', async (_, prepare) => {
        const members = `/projects/${projectId}/members`;
        // Ordinea celor doua cereri variaza, deci repetam
        for (let i = 0; i < 5; i += 1) {
            const assign = await prepare();
            const [assigned, removed] = await Promise.all([assign(), as(ana).delete(`${members}/${mia.id}/remove`)]);

            const isMember = await ProjectMember.count({ where: { projectId, userId: mia.id } });
            const taskCount = await Task.count({ where: { assigneeId: mia.id } });
            if (removed.status === 204) {
                expect(assigned.body.error.code).toBe('INVALID_ASSIGNEE');
                expect([isMember, taskCount]).toEqual([0, 0]);
                await as(ana).post(`${members}/add`, { email: mia.email });
            } else {
                expect(removed.body.error.code).toBe('MEMBER_HAS_TASKS');
                expect(assigned.body.assigneeId).toBe(mia.id);
                expect([isMember, taskCount]).toEqual([1, 1]);
                await Task.destroy({ where: { assigneeId: mia.id } });
            }
        }
    });

    it('doar managerul sterge sarcina, iar istoricul ramane', async () => {
        expect((await as(dan).delete(`/tasks/${task.id}/delete`)).status).toBe(403);
        expect(await Task.count()).toBe(1);

        expect((await as(ana).delete(`/tasks/${task.id}/delete`)).status).toBe(204);
        expect(await Task.count()).toBe(0);
        expect(await ActivityEvent.count({ where: { projectId, taskId: task.id, type: 'TASK_DELETED' } })).toBe(1);
    });
});

describe('tranzitii de stare si istoric (STA)', () => {
    it('fluxul complet U2: TODO -> IN_PROGRESS -> IN_REVIEW -> respins -> aprobat si istoric', async () => {
        // Tranzitie directa TODO -> DONE este respinsa
        const direct = await as(ana).post(`/tasks/${task.id}/change-status`, { status: 'DONE', version: 1 });
        expect(direct.status).toBe(422);
        expect(direct.body.error.code).toBe('INVALID_TRANSITION');

        // Responsabilul porneste sarcina si o trimite la verificare
        const started = await as(dan).post(`/tasks/${task.id}/change-status`, { status: 'IN_PROGRESS', version: 1 });
        expect(started.status).toBe(200);
        expect(started.body).toMatchObject({ status: 'IN_PROGRESS', version: 2 });

        // Blocare fara motiv -> respins; cu motiv -> reuseste; deblocare curata statusReason
        const blockNoReason = await as(dan).post(`/tasks/${task.id}/change-status`, { status: 'BLOCKED', version: 2 });
        expect(blockNoReason.status).toBe(400);
        expect(blockNoReason.body.error.code).toBe('REASON_REQUIRED');

        const blocked = await as(dan).post(`/tasks/${task.id}/change-status`, {
            status: 'BLOCKED', version: 2, reason: 'Asteptam date'
        });
        expect(blocked.status).toBe(200);
        expect(blocked.body).toMatchObject({ status: 'BLOCKED', statusReason: 'Asteptam date', version: 3 });

        const resumed = await as(dan).post(`/tasks/${task.id}/change-status`, { status: 'IN_PROGRESS', version: 3 });
        expect(resumed.status).toBe(200);
        expect(resumed.body).toMatchObject({ status: 'IN_PROGRESS', statusReason: null, version: 4 });

        const inReview = await as(dan).post(`/tasks/${task.id}/change-status`, { status: 'IN_REVIEW', version: 4 });
        expect(inReview.status).toBe(200);
        expect(inReview.body).toMatchObject({ status: 'IN_REVIEW', version: 5 });

        // Responsabilul nu isi poate aproba sau respinge singur sarcina
        expect((await as(dan).post(`/tasks/${task.id}/change-status`, { status: 'DONE', version: 5 })).status).toBe(403);
        expect((await as(dan).post(`/tasks/${task.id}/change-status`, {
            status: 'IN_PROGRESS', version: 5, reason: 'Auto'
        })).status).toBe(403);

        // Managerul respinge fara motiv -> respins; cu motiv -> reuseste
        expect((await as(ana).post(`/tasks/${task.id}/change-status`, {
            status: 'IN_PROGRESS', version: 5
        })).status).toBe(400);

        const rejected = await as(ana).post(`/tasks/${task.id}/change-status`, {
            status: 'IN_PROGRESS', version: 5, reason: 'Lipsesc testele'
        });
        expect(rejected.status).toBe(200);
        expect(rejected.body).toMatchObject({ status: 'IN_PROGRESS', statusReason: 'Lipsesc testele', version: 6 });

        const resubmitted = await as(dan).post(`/tasks/${task.id}/change-status`, { status: 'IN_REVIEW', version: 6 });
        expect(resubmitted.status).toBe(200);

        const approved = await as(ana).post(`/tasks/${task.id}/change-status`, { status: 'DONE', version: 7 });
        expect(approved.status).toBe(200);
        expect(approved.body).toMatchObject({ status: 'DONE', statusReason: null, version: 8 });

        // Cererea repetata cu versiunea veche primeste 409, nu 422
        const repeat = await as(ana).post(`/tasks/${task.id}/change-status`, { status: 'DONE', version: 7 });
        expect(repeat.status).toBe(409);
        expect(repeat.body.error.code).toBe('VERSION_CONFLICT');
        expect(repeat.body.error.details.task).toMatchObject({ status: 'DONE', version: 8 });

        // Redeschiderea cere motiv si rol de manager
        expect((await as(dan).post(`/tasks/${task.id}/change-status`, {
            status: 'IN_PROGRESS', version: 8, reason: 'Reopen'
        })).status).toBe(403);
        expect((await as(ana).post(`/tasks/${task.id}/change-status`, {
            status: 'IN_PROGRESS', version: 8
        })).status).toBe(400);

        // Verificam istoricul complet cu actor si fara googleSub
        const history = await as(dan).get(`/tasks/${task.id}/history`);
        expect(history.status).toBe(200);
        expect(history.body).toHaveLength(8);
        expect(history.body[0].type).toBe('TASK_CREATED');
        expect(history.body.filter((e) => e.type === 'TASK_STATUS_CHANGED')).toHaveLength(7);
        expect(history.body[1].actor).toMatchObject({ id: dan.id, email: dan.email });
        expect(history.body[1].actor).not.toHaveProperty('googleSub');
    });

    it('respinge pornirea fara responsabil, membrul neasignat, nemembrul si emoji in motiv', async () => {
        const free = (await as(ana).post(`/boards/${boardId}/tasks/create`, { title: 'Libera' })).body;

        const noAssignee = await as(ana).post(`/tasks/${free.id}/change-status`, { status: 'IN_PROGRESS', version: 1 });
        expect(noAssignee.status).toBe(422);
        expect(noAssignee.body.error.code).toBe('ASSIGNEE_REQUIRED');

        const nonAssignee = await as(mia).post(`/tasks/${task.id}/change-status`, { status: 'IN_PROGRESS', version: 1 });
        expect(nonAssignee.status).toBe(403);

        const nonMember = await as(ion).post(`/tasks/${task.id}/change-status`, { status: 'IN_PROGRESS', version: 1 });
        expect(nonMember.status).toBe(404);
        expect((await as(ion).get(`/tasks/${task.id}/history`)).status).toBe(404);

        await as(dan).post(`/tasks/${task.id}/change-status`, { status: 'IN_PROGRESS', version: 1 });
        const emoji = await as(dan).post(`/tasks/${task.id}/change-status`, {
            status: 'BLOCKED', version: 2, reason: 'Blocat 😀'
        });
        expect(emoji.status).toBe(400);
        expect(emoji.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('o sarcina terminata nu se redeschide cu un responsabil scos din proiect (I3)', async () => {
        const move = (status, version, reason) => (
            as(ana).post(`/tasks/${task.id}/change-status`, { status, version, reason })
        );
        await move('IN_PROGRESS', 1);
        await move('IN_REVIEW', 2);
        expect((await move('DONE', 3)).status).toBe(200);
        expect((await as(ana).delete(`/projects/${projectId}/members/${dan.id}/remove`)).status).toBe(204);

        const refused = await move('IN_PROGRESS', 4, 'Mai trebuie lucrat');
        expect(refused.status).toBe(422);
        expect(refused.body.error.code).toBe('INVALID_ASSIGNEE');
        expect(await Task.findByPk(task.id)).toMatchObject({ status: 'DONE', version: 4 });

        // Dupa ce alegem un responsabil din proiect, redeschiderea merge
        expect((await as(ana).patch(`/tasks/${task.id}/update`, { version: 4, assigneeId: mia.id })).status).toBe(200);
        const reopened = await move('IN_PROGRESS', 5, 'Mai trebuie lucrat');
        expect(reopened.status).toBe(200);
        expect(reopened.body).toMatchObject({ status: 'IN_PROGRESS', assigneeId: mia.id });
    });

    it('doua tranzitii simultane pe aceeasi versiune: una reuseste, una primeste 409', async () => {
        const responses = await Promise.all([
            as(ana).post(`/tasks/${task.id}/change-status`, { status: 'IN_PROGRESS', version: 1 }),
            as(dan).post(`/tasks/${task.id}/change-status`, { status: 'IN_PROGRESS', version: 1 })
        ]);
        expect(responses.filter((r) => r.status === 200)).toHaveLength(1);
        expect(responses.filter((r) => r.status === 409)).toHaveLength(1);
        expect(await ActivityEvent.count({ where: { taskId: task.id, type: 'TASK_STATUS_CHANGED' } })).toBe(1);
    });
});
