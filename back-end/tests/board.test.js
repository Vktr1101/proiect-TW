import { beforeEach, describe, expect, it } from 'vitest';
import { ActivityEvent, Board, BoardColumn } from '../models/index.js';
import { TASK_STATUSES } from '../models/task.js';
import { anonymous, as, createUser, resetDb } from './helpers.js';

let ana, dan, ion, projectId, boardsUrl, boardId;

beforeEach(async () => {
    await resetDb();
    [ana, dan, ion] = [await createUser('Ana'), await createUser('Dan'), await createUser('Ion')];
    projectId = (await as(ana).post('/projects/create', { name: 'Proiect' })).body.id;
    boardsUrl = `/projects/${projectId}/boards`;
    await as(ana).post(`/projects/${projectId}/members/add`, { email: dan.email });
    boardId = (await as(ana).post(`${boardsUrl}/create`, { name: 'Dezvoltare' })).body.id;
});

describe('panouri si coloane', () => {
    it('cere autentificare', async () => {
        expect((await anonymous().get(`/api${boardsUrl}/all`)).status).toBe(401);
        expect((await anonymous().get(`/api/boards/${boardId}/details`)).status).toBe(401);
    });

    it('crearea panoului adauga automat cele 5 coloane si scrie in istoric', async () => {
        const res = await as(ana).post(`${boardsUrl}/create`, { name: 'Organizare' });
        expect(res.status).toBe(201);
        expect(res.body).toMatchObject({ projectId, name: 'Organizare', role: 'MANAGER' });
        expect(res.body.columns.map((c) => c.status)).toEqual(TASK_STATUSES);
        expect(res.body.columns.map((c) => c.position)).toEqual([0, 1, 2, 3, 4]);
        expect(res.body.columns.every((c) => Number.isInteger(c.id) && c.id > 0)).toBe(true);
        expect(await BoardColumn.count({ where: { boardId: res.body.id } })).toBe(5);
        expect(await ActivityEvent.count({ where: { projectId, type: 'BOARD_CREATED' } })).toBe(2);
    });

    it('respinge numele duplicat si la creare concurenta', async () => {
        const dup = await as(ana).post(`${boardsUrl}/create`, { name: 'Dezvoltare' });
        expect(dup.status).toBe(409);
        expect(dup.body.error.code).toBe('BOARD_EXISTS');

        const concurrent = await Promise.all([
            as(ana).post(`${boardsUrl}/create`, { name: 'Sprint' }),
            as(ana).post(`${boardsUrl}/create`, { name: 'Sprint' })
        ]);
        expect(concurrent.filter((r) => r.status === 201)).toHaveLength(1);
        expect(concurrent.filter((r) => r.status === 409)).toHaveLength(1);
        expect(await Board.count({ where: { projectId, name: 'Sprint' } })).toBe(1);
    });

    it.each([
        ['nume lipsa', {}],
        ['nume gol', { name: '   ' }],
        ['nume prea lung', { name: 'a'.repeat(121) }],
        ['emoji', { name: 'Panou 😀' }],
        ['camp necunoscut', { name: 'X', projectId: 99 }]
    ])('respinge la creare: %s', async (_, body) => {
        const res = await as(ana).post(`${boardsUrl}/create`, body);
        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
        expect(await Board.count()).toBe(1);
    });

    it('orice membru vede panourile si detaliile cu coloanele ordonate', async () => {
        const list = await as(dan).get(`${boardsUrl}/all`);
        expect(list.status).toBe(200);
        expect(list.body).toHaveLength(1);
        expect(list.body[0].columns).toHaveLength(5);

        const details = await as(dan).get(`/boards/${boardId}/details`);
        expect(details.status).toBe(200);
        expect(details.body).toMatchObject({ id: boardId, name: 'Dezvoltare', role: 'MEMBER' });
        expect(details.body.columns.map((c) => c.status)).toEqual(TASK_STATUSES);
    });

    it('un MEMBER primeste 403 la creare, modificare, coloane si stergere', async () => {
        const responses = [
            await as(dan).post(`${boardsUrl}/create`, { name: 'Nou' }),
            await as(dan).patch(`/boards/${boardId}/update`, { name: 'Furat' }),
            await as(dan).patch(`/boards/${boardId}/columns/update`, {
                columns: [{ status: 'TODO', title: 'Alt titlu' }]
            }),
            await as(dan).delete(`/boards/${boardId}/delete`)
        ];
        expect(responses.map((r) => r.status)).toEqual([403, 403, 403, 403]);
        expect((await Board.findByPk(boardId)).name).toBe('Dezvoltare');
    });

    it('un nemembru primeste 404 la orice operatie', async () => {
        const responses = [
            await as(ion).get(`${boardsUrl}/all`),
            await as(ion).post(`${boardsUrl}/create`, { name: 'Furat' }),
            await as(ion).get(`/boards/${boardId}/details`),
            await as(ion).patch(`/boards/${boardId}/update`, { name: 'Furat' }),
            await as(ion).patch(`/boards/${boardId}/columns/update`, {
                columns: [{ status: 'TODO', title: 'Furat' }]
            }),
            await as(ion).delete(`/boards/${boardId}/delete`)
        ];
        expect(responses.map((r) => r.status)).toEqual([404, 404, 404, 404, 404, 404]);
        expect(await Board.count()).toBe(1);
    });

    it.each(['abc', '0', '-1', '999'])('id-ul de panou %s primeste 404', async (id) => {
        const res = await as(ana).get(`/boards/${id}/details`);
        expect(res.status).toBe(404);
        expect(res.body.error.code).toBe('BOARD_NOT_FOUND');
    });

    it('managerul redenumeste panoul; acelasi nume nu scrie in istoric; duplicatul da 409', async () => {
        await as(ana).post(`${boardsUrl}/create`, { name: 'Al doilea' });

        const same = await as(ana).patch(`/boards/${boardId}/update`, { name: 'Dezvoltare' });
        expect(same.status).toBe(200);
        expect(await ActivityEvent.count({ where: { type: 'BOARD_UPDATED' } })).toBe(0);

        const dup = await as(ana).patch(`/boards/${boardId}/update`, { name: 'Al doilea' });
        expect(dup.status).toBe(409);
        expect(dup.body.error.code).toBe('BOARD_EXISTS');

        const ok = await as(ana).patch(`/boards/${boardId}/update`, { name: 'Implementare' });
        expect(ok.status).toBe(200);
        expect(ok.body.name).toBe('Implementare');
        expect(await ActivityEvent.count({ where: { type: 'BOARD_UPDATED' } })).toBe(1);
    });

    it('managerul redenumeste si reordoneaza coloanele, iar cele 5 raman', async () => {
        const res = await as(ana).patch(`/boards/${boardId}/columns/update`, {
            columns: [
                { status: 'TODO', title: 'De inceput', position: 1 },
                { status: 'IN_PROGRESS', position: 0 }
            ]
        });
        expect(res.status).toBe(200);
        expect(res.body.columns).toHaveLength(5);
        expect(res.body.columns[0]).toMatchObject({ status: 'IN_PROGRESS', position: 0 });
        expect(res.body.columns[1]).toMatchObject({ status: 'TODO', title: 'De inceput', position: 1 });
        expect(await ActivityEvent.count({ where: { type: 'BOARD_COLUMNS_UPDATED' } })).toBe(1);

        const noChange = await as(ana).patch(`/boards/${boardId}/columns/update`, {
            columns: [{ status: 'TODO', title: 'De inceput', position: 1 }]
        });
        expect(noChange.status).toBe(200);
        expect(await ActivityEvent.count({ where: { type: 'BOARD_COLUMNS_UPDATED' } })).toBe(1);
    });

    it.each([
        ['lista goala', { columns: [] }],
        ['stare invalida', { columns: [{ status: 'NECUNOSCUT', title: 'X' }] }],
        ['fara title sau position', { columns: [{ status: 'TODO' }] }],
        ['stare duplicata', { columns: [{ status: 'TODO', title: 'A' }, { status: 'TODO', title: 'B' }] }],
        ['pozitie duplicata', { columns: [{ status: 'TODO', position: 1 }, { status: 'DONE', position: 1 }] }],
        ['emoji in titlu', { columns: [{ status: 'TODO', title: 'Start 😀' }] }],
        ['pozitie negativa', { columns: [{ status: 'TODO', position: -1 }] }]
    ])('respinge actualizarea coloanelor: %s', async (_, body) => {
        const res = await as(ana).patch(`/boards/${boardId}/columns/update`, body);
        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
        expect(await ActivityEvent.count({ where: { type: 'BOARD_COLUMNS_UPDATED' } })).toBe(0);
    });

    it('managerul sterge panoul; coloanele dispar, istoricul ramane in proiect', async () => {
        const res = await as(ana).delete(`/boards/${boardId}/delete`);
        expect(res.status).toBe(204);
        expect(await Board.count()).toBe(0);
        expect(await BoardColumn.count()).toBe(0);
        expect(await ActivityEvent.count({ where: { projectId, type: 'BOARD_DELETED' } })).toBe(1);
    });
});
