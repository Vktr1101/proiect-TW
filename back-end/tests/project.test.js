import { beforeEach, describe, expect, it } from 'vitest';
import { ActivityEvent, Project, ProjectMember } from '../models/index.js';
import { anonymous, as, createUser, resetDb } from './helpers.js';

let ana, dan, ion, projectId;

beforeEach(async () => {
    await resetDb();
    [ana, dan, ion] = [await createUser('Ana'), await createUser('Dan'), await createUser('Ion')];
    const res = await as(ana).post('/projects/create', { name: 'Licență', description: 'Lucrare' });
    projectId = res.body.id;
    await as(ana).post(`/projects/${projectId}/members/add`, { email: dan.email });
});

describe('proiecte', () => {
    it('cere autentificare', async () => {
        const res = await anonymous().get('/api/projects/all');
        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe('UNAUTHENTICATED');
    });

    it('cine creeaza proiectul devine manager, iar istoricul se salveaza', async () => {
        const res = await as(ana).get(`/projects/${projectId}/details`);
        expect(res.body).toMatchObject({ name: 'Licență', description: 'Lucrare', role: 'MANAGER' });
        expect(await ActivityEvent.count({ where: { projectId, type: 'PROJECT_CREATED' } })).toBe(1);
    });

    it('fiecare vede doar proiectele lui, cu rolul lui', async () => {
        expect((await as(dan).get('/projects/all')).body).toMatchObject([{ id: projectId, role: 'MEMBER' }]);
        expect((await as(ion).get('/projects/all')).body).toEqual([]);
    });

    it.each([
        ['nume lipsa', {}, 'name'],
        ['nume gol', { name: '   ' }, 'name'],
        ['nume prea lung', { name: 'a'.repeat(121) }, 'name'],
        ['emoji', { name: 'Proiect 😀' }, 'name'],
        ['camp necunoscut', { name: 'X', createdById: 99 }, '']
    ])('respinge la creare: %s', async (_, body, field) => {
        const res = await as(ana).post('/projects/create', body);
        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
        expect(res.body.error.details[0].field).toBe(field);
        expect(await Project.count()).toBe(1);
    });

    it('respinge o modificare goala si un JSON scris gresit', async () => {
        expect((await as(ana).patch(`/projects/${projectId}/update`, {})).status).toBe(400);
        const res = await as(ana).post('/projects/create').set('Content-Type', 'application/json').send('{gresit');
        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('BAD_REQUEST');
    });

    it('managerul modifica si sterge proiectul', async () => {
        const res = await as(ana).patch(`/projects/${projectId}/update`, { name: 'Nou' });
        expect(res.status).toBe(200);
        expect(res.body).toMatchObject({ name: 'Nou', description: 'Lucrare' });

        expect((await as(ana).delete(`/projects/${projectId}/delete`)).status).toBe(204);
        expect(await Project.count()).toBe(0);
        expect(await ProjectMember.count()).toBe(0);
    });

    it('un MEMBER primeste 403, iar proiectul ramane neschimbat', async () => {
        expect((await as(dan).patch(`/projects/${projectId}/update`, { name: 'Furat' })).status).toBe(403);
        expect((await as(dan).delete(`/projects/${projectId}/delete`)).status).toBe(403);
        expect((await Project.findByPk(projectId)).name).toBe('Licență');
    });

    it('un nemembru primeste 404 la orice operatie', async () => {
        const responses = [
            await as(ion).get(`/projects/${projectId}/details`),
            await as(ion).patch(`/projects/${projectId}/update`, { name: 'Furat' }),
            await as(ion).delete(`/projects/${projectId}/delete`)
        ];
        expect(responses.map((res) => res.status)).toEqual([404, 404, 404]);
        expect((await Project.findByPk(projectId)).name).toBe('Licență');
    });

    it.each(['abc', '0', '-1', '1.5', '99999999999', '999'])('id-ul %s primeste 404', async (id) => {
        expect((await as(ana).get(`/projects/${id}/details`)).status).toBe(404);
    });

    it('o ruta inexistenta primeste 404 in formatul comun', async () => {
        const res = await as(ana).get('/nimic');
        expect(res.status).toBe(404);
        expect(res.body.error.code).toBe('ROUTE_NOT_FOUND');
    });
});
