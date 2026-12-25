import { beforeEach, describe, expect, it } from 'vitest';
import { ActivityEvent, Board, ProjectMember, Task } from '../models/index.js';
import { as, createUser, resetDb } from './helpers.js';

let ana, dan, ion, projectId, members;

beforeEach(async () => {
    await resetDb();
    [ana, dan, ion] = [await createUser('Ana'), await createUser('Dan'), await createUser('Ion')];
    projectId = (await as(ana).post('/projects/create', { name: 'Proiect' })).body.id;
    members = `/projects/${projectId}/members`;
    await as(ana).post(`${members}/add`, { email: dan.email });
});

const addTask = async (status) => {
    const board = await Board.create({ projectId, name: `Panou ${status}` });
    return Task.create({ boardId: board.id, title: 'T', status, assigneeId: dan.id, createdById: ana.id });
};

describe('membri', () => {
    it('orice membru vede lista', async () => {
        const res = await as(dan).get(`${members}/all`);
        expect(res.status).toBe(200);
        expect(res.body).toMatchObject([
            { userId: ana.id, role: 'MANAGER' },
            { userId: dan.id, role: 'MEMBER', email: dan.email }
        ]);
        expect(res.body[0]).not.toHaveProperty('googleSub');
    });

    it('managerul adauga un membru, iar acesta primeste acces', async () => {
        const res = await as(ana).post(`${members}/add`, { email: ion.email, role: 'MANAGER' });
        expect(res.status).toBe(201);
        expect(res.body).toMatchObject({ userId: ion.id, role: 'MANAGER' });
        expect((await as(ion).get(`/projects/${projectId}/details`)).status).toBe(200);
    });

    it.each([
        ['email invalid', { email: 'nu-e-email' }, 400, 'VALIDATION_ERROR'],
        ['rol invalid', { email: 'ion@test.ro', role: 'SEF' }, 400, 'VALIDATION_ERROR'],
        ['persoana fara cont', { email: 'nimeni@test.ro' }, 404, 'USER_NOT_FOUND'],
        ['membru existent', { email: 'dan@test.ro' }, 409, 'ALREADY_MEMBER']
    ])('respinge la adaugare: %s', async (_, body, status, code) => {
        const res = await as(ana).post(`${members}/add`, body);
        expect(res.status).toBe(status);
        expect(res.body.error.code).toBe(code);
        expect(await ProjectMember.count()).toBe(2);
    });

    it('un MEMBER nu poate gestiona membri', async () => {
        const responses = [
            await as(dan).post(`${members}/add`, { email: ion.email }),
            await as(dan).patch(`${members}/${dan.id}/change-role`, { role: 'MANAGER' }),
            await as(dan).delete(`${members}/${ana.id}/remove`)
        ];
        expect(responses.map((res) => res.status)).toEqual([403, 403, 403]);
        expect(await ProjectMember.count({ where: { role: 'MANAGER' } })).toBe(1);
        expect(await ProjectMember.count()).toBe(2);
    });

    it('un nemembru nu vede si nu modifica membrii', async () => {
        expect((await as(ion).get(`${members}/all`)).status).toBe(404);
        expect((await as(ion).post(`${members}/add`, { email: ion.email })).status).toBe(404);
        expect(await ProjectMember.count()).toBe(2);
    });

    it('schimba rolul si nu scrie in istoric daca rolul era deja acela', async () => {
        const url = `${members}/${dan.id}/change-role`;
        expect((await as(ana).patch(url, { role: 'MANAGER' })).body.role).toBe('MANAGER');
        expect((await as(ana).patch(url, { role: 'MANAGER' })).status).toBe(200);
        const events = await ActivityEvent.findAll({ where: { type: 'MEMBER_ROLE_CHANGED' } });
        expect(events).toHaveLength(1);
        expect(events[0].actorId).toBe(ana.id);
    });

    it('ultimul manager nu poate fi scos sau retrogradat', async () => {
        const url = `${members}/${ana.id}`;
        const responses = [await as(ana).delete(`${url}/remove`), await as(ana).patch(`${url}/change-role`, { role: 'MEMBER' })];
        expect(responses.map((res) => res.body.error.code)).toEqual(['LAST_MANAGER', 'LAST_MANAGER']);
        expect(await ProjectMember.count({ where: { role: 'MANAGER' } })).toBe(1);
    });

    it('doi manageri care se scot reciproc in acelasi timp nu lasa proiectul fara manager', async () => {
        await as(ana).patch(`${members}/${dan.id}/change-role`, { role: 'MANAGER' });
        const responses = await Promise.all([
            as(ana).delete(`${members}/${dan.id}/remove`),
            as(dan).delete(`${members}/${ana.id}/remove`)
        ]);
        expect(responses.filter((res) => res.status === 204)).toHaveLength(1);
        expect(await ProjectMember.count({ where: { role: 'MANAGER' } })).toBe(1);
    });

    it('un membru scos pierde accesul imediat', async () => {
        expect((await as(ana).delete(`${members}/${dan.id}/remove`)).status).toBe(204);
        expect((await as(dan).get(`/projects/${projectId}/details`)).status).toBe(404);
        expect((await as(ana).delete(`${members}/${dan.id}/remove`)).body.error.code).toBe('MEMBER_NOT_FOUND');
    });

    it('un membru cu sarcini neterminate nu poate fi scos', async () => {
        const task = await addTask('IN_PROGRESS');
        const res = await as(ana).delete(`${members}/${dan.id}/remove`);
        expect(res.status).toBe(409);
        expect(res.body.error).toMatchObject({ code: 'MEMBER_HAS_TASKS', details: { unfinishedTasks: 1 } });

        await task.update({ status: 'DONE' });
        expect((await as(ana).delete(`${members}/${dan.id}/remove`)).status).toBe(204);
    });
});
