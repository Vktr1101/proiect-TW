import http from 'node:http';
import jwt from 'jsonwebtoken';
import { beforeEach, describe, expect, it } from 'vitest';
import app from '../server.js';
import { TOKEN_COOKIE } from '../config/auth.js';
import { ActivityEvent, Comment } from '../models/index.js';
import { anonymous, as, createUser, resetDb } from './helpers.js';

let ana, dan, ion, projectId, boardId, taskId;

beforeEach(async () => {
    await resetDb();
    [ana, dan, ion] = [await createUser('Ana'), await createUser('Dan'), await createUser('Ion')];
    projectId = (await as(ana).post('/projects/create', { name: 'Proiect' })).body.id;
    await as(ana).post(`/projects/${projectId}/members/add`, { email: dan.email });
    boardId = (await as(ana).post(`/projects/${projectId}/boards/create`, { name: 'Dezvoltare' })).body.id;
    taskId = (await as(ana).post(`/boards/${boardId}/tasks/create`, { title: 'Sarcina' })).body.id;
});

describe('comentarii', () => {
    it('cere autentificare si blocheaza nemembrii cu 404', async () => {
        expect((await anonymous().get(`/api/tasks/${taskId}/comments/all`)).status).toBe(401);
        expect((await anonymous().post(`/api/tasks/${taskId}/comments/add`, { body: 'Hi' })).status).toBe(401);

        expect((await as(ion).get(`/tasks/${taskId}/comments/all`)).status).toBe(404);
        expect((await as(ion).post(`/tasks/${taskId}/comments/add`, { body: 'Furat' })).status).toBe(404);
        expect(await Comment.count()).toBe(0);
    });

    it('membrii adauga si vad comentariile in ordine, cu istoric si fara googleSub', async () => {
        const c1 = await as(dan).post(`/tasks/${taskId}/comments/add`, { body: 'Primul comentariu cu diacritice: șțâăî' });
        const c2 = await as(ana).post(`/tasks/${taskId}/comments/add`, { body: 'Al doilea comentariu' });

        expect(c1.status).toBe(201);
        expect(c2.status).toBe(201);
        expect(c1.body.author).toMatchObject({ id: dan.id, email: dan.email });
        expect(c1.body.author).not.toHaveProperty('googleSub');

        const list = await as(dan).get(`/tasks/${taskId}/comments/all`);
        expect(list.status).toBe(200);
        expect(list.body.map((c) => c.id)).toEqual([c1.body.id, c2.body.id]);
        expect(await ActivityEvent.count({ where: { projectId, taskId, type: 'COMMENT_ADDED' } })).toBe(2);
    });

    it.each([
        ['text lipsa', {}],
        ['text gol', { body: '   ' }],
        ['text prea lung', { body: 'a'.repeat(2001) }],
        ['emoji', { body: 'Super 😀' }],
        ['camp necunoscut', { body: 'Ok', authorId: 99 }]
    ])('respinge comentariul invalid: %s', async (_, payload) => {
        const res = await as(dan).post(`/tasks/${taskId}/comments/add`, payload);
        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
        expect(await Comment.count()).toBe(0);
        expect(await ActivityEvent.count({ where: { type: 'COMMENT_ADDED' } })).toBe(0);
    });

    it('emite evenimentul COMMENT_ADDED pe fluxul SSE dupa salvare', async () => {
        const server = http.createServer(app);
        await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
        const port = server.address().port;
        const token = jwt.sign({ id: ana.id }, process.env.JWT_SECRET, { expiresIn: 60 });

        try {
            const received = await new Promise((resolve, reject) => {
                let buffer = '';
                const req = http.get(`http://127.0.0.1:${port}/api/projects/${projectId}/events`, {
                    headers: { Cookie: `${TOKEN_COOKIE}=${token}` }
                }, (res) => {
                    res.setEncoding('utf8');
                    res.on('data', async (chunk) => {
                        buffer += chunk;
                        const blocks = buffer.split('\n\n');
                        buffer = blocks.pop();
                        for (const block of blocks) {
                            if (block.includes('event: connected')) {
                                await as(dan).post(`/tasks/${taskId}/comments/add`, { body: 'Live comment' });
                            }
                            if (block.includes('event: COMMENT_ADDED')) {
                                const dataLine = block.split('\n').find((l) => l.startsWith('data: '));
                                req.destroy();
                                resolve(JSON.parse(dataLine.slice(6)));
                            }
                        }
                    });
                });
                req.on('error', reject);
                setTimeout(() => {
                    req.destroy();
                    reject(new Error('Timeout waiting for COMMENT_ADDED'));
                }, 3000);
            });

            expect(received.data).toMatchObject({ taskId, authorId: dan.id, body: 'Live comment' });
        } finally {
            await new Promise((resolve) => server.close(resolve));
        }
    });
});
