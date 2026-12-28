import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ActivityEvent, db, ProjectMember } from '../models/index.js';
import { as, createUser, resetDb } from './helpers.js';

let ana, dan, mia, projectId, boardId, taskId, log;

beforeEach(async () => {
    await resetDb();
    [ana, dan, mia] = [await createUser('Ana'), await createUser('Dan'), await createUser('Mia')];
    projectId = (await as(ana).post('/projects/create', { name: 'Proiect' })).body.id;
    await as(ana).post(`/projects/${projectId}/members/add`, { email: dan.email });
    boardId = (await as(ana).post(`/projects/${projectId}/boards/create`, { name: 'Panou' })).body.id;
    taskId = (await as(ana).post(`/boards/${boardId}/tasks/create`, { title: 'Sarcina', assigneeId: ana.id })).body.id;
    log = vi.spyOn(console, 'log').mockImplementation(() => {});
});

afterEach(() => {
    vi.restoreAllMocks();
});

const expectInternalError = (res) => {
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: { code: 'INTERNAL_ERROR', message: 'A aparut o eroare pe server!' } });
};

// Toate randurile din toate tabelele
const readDatabase = async () => {
    const content = {};
    for (const model of Object.values(db.models)) {
        content[model.name] = await model.findAll({ raw: true, order: [['id', 'ASC']] });
    }
    return content;
};

describe('eroare neasteptata', () => {
    it('raspunde cu 500 in formatul comun, iar detaliile raman doar in consola', async () => {
        const error = new Error('detaliu intern: parola bazei');
        vi.spyOn(ProjectMember, 'findOne').mockRejectedValue(error);

        const res = await as(ana).get(`/projects/${projectId}/details`);
        expectInternalError(res);
        expect(res.text).not.toContain('detaliu intern');
        expect(log).toHaveBeenCalledWith(error);
    });
});

describe('I6: daca istoricul nu se poate salva, nici modificarea nu ramane', () => {
    it.each([
        ['creare proiect', () => as(ana).post('/projects/create', { name: 'Nou' })],
        ['modificare proiect', () => as(ana).patch(`/projects/${projectId}/update`, { name: 'Nou' })],
        ['adaugare membru', () => as(ana).post(`/projects/${projectId}/members/add`, { email: mia.email })],
        ['schimbare rol', () => as(ana).patch(`/projects/${projectId}/members/${dan.id}/change-role`, { role: 'MANAGER' })],
        ['scoatere membru', () => as(ana).delete(`/projects/${projectId}/members/${dan.id}/remove`)],
        ['creare panou', () => as(ana).post(`/projects/${projectId}/boards/create`, { name: 'Nou' })],
        ['modificare panou', () => as(ana).patch(`/boards/${boardId}/update`, { name: 'Nou' })],
        ['modificare coloane', () => as(ana).patch(`/boards/${boardId}/columns/update`, {
            columns: [{ status: 'TODO', title: 'Nou' }]
        })],
        ['stergere panou', () => as(ana).delete(`/boards/${boardId}/delete`)],
        ['creare sarcina', () => as(ana).post(`/boards/${boardId}/tasks/create`, { title: 'Noua' })],
        ['modificare sarcina', () => as(ana).patch(`/tasks/${taskId}/update`, { version: 1, title: 'Noua' })],
        ['schimbare stare', () => as(ana).post(`/tasks/${taskId}/change-status`, { version: 1, status: 'IN_PROGRESS' })],
        ['stergere sarcina', () => as(ana).delete(`/tasks/${taskId}/delete`)],
        ['adaugare comentariu', () => as(ana).post(`/tasks/${taskId}/comments/add`, { body: 'Salut' })]
    ])('%s', async (_, send) => {
        const before = await readDatabase();
        const createEvent = vi.spyOn(ActivityEvent, 'create').mockRejectedValue(new Error('istoric indisponibil'));

        expectInternalError(await send());
        expect(createEvent).toHaveBeenCalledTimes(1);
        expect(await readDatabase()).toEqual(before);

        // Aceeasi cerere reuseste cand istoricul merge din nou, deci doar el a oprit-o
        createEvent.mockRestore();
        expect((await send()).status).toBeLessThan(300);
        expect(await readDatabase()).not.toEqual(before);
    });
});
