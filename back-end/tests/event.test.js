import http from 'node:http';
import jwt from 'jsonwebtoken';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../server.js';
import { TOKEN_COOKIE } from '../config/auth.js';
import { getConnectionCount } from '../config/events.js';
import { anonymous, as, createUser, resetDb } from './helpers.js';

let server, baseUrl, ana, dan, ion, projectId, otherProjectId, boardId;

beforeAll(async () => {
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
});

afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
});

beforeEach(async () => {
    await resetDb();
    [ana, dan, ion] = [await createUser('Ana'), await createUser('Dan'), await createUser('Ion')];
    projectId = (await as(ana).post('/projects/create', { name: 'Proiect' })).body.id;
    await as(ana).post(`/projects/${projectId}/members/add`, { email: dan.email });
    boardId = (await as(ana).post(`/projects/${projectId}/boards/create`, { name: 'Dezvoltare' })).body.id;

    otherProjectId = (await as(ion).post('/projects/create', { name: 'Strain' })).body.id;
});

const openStream = (user, pid) => new Promise((resolve, reject) => {
    const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: 60 });
    const events = [];
    const waiters = [];
    let buffer = '';
    let isClosed = false;
    let resolveClosed;
    const closed = new Promise((r) => {
        resolveClosed = r;
    });

    const req = http.get(`${baseUrl}/api/projects/${pid}/events`, {
        headers: { Cookie: `${TOKEN_COOKIE}=${token}` }
    }, (res) => {
        if (res.statusCode !== 200) {
            res.resume();
            reject(new Error(`Unexpected SSE status ${res.statusCode}`));
            return;
        }

        const flushWaiters = () => {
            for (let i = waiters.length - 1; i >= 0; i -= 1) {
                const w = waiters[i];
                const match = events.find((e) => e.event === w.type);
                if (match) {
                    waiters.splice(i, 1);
                    clearTimeout(w.timer);
                    w.resolve(match);
                }
            }
        };

        res.setEncoding('utf8');
        res.on('data', (chunk) => {
            buffer += chunk;
            const blocks = buffer.split('\n\n');
            buffer = blocks.pop();
            for (const block of blocks) {
                const eventLine = block.split('\n').find((l) => l.startsWith('event: '));
                const dataLine = block.split('\n').find((l) => l.startsWith('data: '));
                if (eventLine && dataLine) {
                    const parsed = { event: eventLine.slice(7).trim(), data: JSON.parse(dataLine.slice(6)) };
                    events.push(parsed);
                    if (parsed.event === 'connected') {
                        resolve(client);
                    }
                    flushWaiters();
                }
            }
        });

        const markClosed = () => {
            if (!isClosed) {
                isClosed = true;
                resolveClosed();
            }
        };
        res.on('end', markClosed);
        res.on('close', markClosed);

        const client = {
            events,
            closed,
            isClosed: () => isClosed,
            waitFor: (type, timeoutMs = 3000) => {
                const existing = events.find((e) => e.event === type);
                if (existing) {
                    return Promise.resolve(existing);
                }
                return new Promise((resWait, rejWait) => {
                    const timer = setTimeout(() => rejWait(new Error(`Timeout waiting for ${type}`)), timeoutMs);
                    waiters.push({ type, timer, resolve: resWait });
                });
            },
            close: () => {
                req.destroy();
                return closed;
            }
        };
    });

    req.on('error', (err) => {
        if (!isClosed) {
            isClosed = true;
            resolveClosed();
        }
        reject(err);
    });
});

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

describe('timp real SSE (RTM)', () => {
    it('cere autentificare si ascunde proiectele straine cu 404', async () => {
        expect((await anonymous().get(`/api/projects/${projectId}/events`)).status).toBe(401);
        expect((await as(ion).get(`/projects/${projectId}/events`)).status).toBe(404);
    });

    it('propaga evenimentele dupa commit doar catre membrii proiectului', async () => {
        const danStream = await openStream(dan, projectId);
        const ionStream = await openStream(ion, otherProjectId);

        try {
            const task = (await as(ana).post(`/boards/${boardId}/tasks/create`, {
                title: 'Live task',
                assigneeId: dan.id
            })).body;
            const createdEvent = await danStream.waitFor('TASK_CREATED');
            expect(createdEvent.data.data).toMatchObject({ id: task.id, title: 'Live task', version: 1 });
            expect(typeof createdEvent.data.sentAt).toBe('number');

            await as(ana).patch(`/tasks/${task.id}/update`, { version: 1, title: 'Modificat' });
            const updatedEvent = await danStream.waitFor('TASK_UPDATED');
            expect(updatedEvent.data.data).toMatchObject({ id: task.id, title: 'Modificat', version: 2 });

            await as(dan).post(`/tasks/${task.id}/change-status`, { status: 'IN_PROGRESS', version: 2 });
            const statusEvent = await danStream.waitFor('TASK_STATUS_CHANGED');
            expect(statusEvent.data.data).toMatchObject({ id: task.id, status: 'IN_PROGRESS', version: 3 });

            // Eroarea nu emite eveniment si nici actualizarea fara schimbare
            await as(ana).patch(`/tasks/${task.id}/update`, { version: 1, title: 'Vechi' });
            await as(ana).patch(`/tasks/${task.id}/update`, { version: 3, title: 'Modificat' });
            await as(ana).delete(`/tasks/${task.id}/delete`);
            const deletedEvent = await danStream.waitFor('TASK_DELETED');
            expect(deletedEvent.data.data).toMatchObject({ id: task.id, boardId });

            await delay(100);
            expect(danStream.events.filter((e) => e.event === 'TASK_UPDATED')).toHaveLength(1);
            // Ion (din alt proiect) nu a primit niciun eveniment din proiectul 1
            expect(ionStream.events.map((e) => e.event)).toEqual(['connected']);
        } finally {
            await danStream.close();
            await ionStream.close();
        }

        await delay(50);
        expect(getConnectionCount(projectId)).toBe(0);
        expect(getConnectionCount(otherProjectId)).toBe(0);
    });

    it('inchide conexiunea membrului scos si nu ii trimite niciun eveniment ulterior (I7 / U4)', async () => {
        const anaStream = await openStream(ana, projectId);
        const danStream = await openStream(dan, projectId);

        try {
            expect((await as(ana).delete(`/projects/${projectId}/members/${dan.id}/remove`)).status).toBe(204);
            await danStream.closed;
            expect(danStream.isClosed()).toBe(true);

            const removedEvent = await anaStream.waitFor('MEMBER_REMOVED');
            expect(removedEvent.data.data).toEqual({ userId: dan.id });

            await as(ana).post(`/boards/${boardId}/tasks/create`, { title: 'Dupa scoatere' });
            await anaStream.waitFor('TASK_CREATED');
            await delay(100);

            expect(danStream.events.map((e) => e.event)).toEqual(['connected']);
            expect((await as(dan).get(`/projects/${projectId}/events`)).status).toBe(404);
        } finally {
            await anaStream.close();
            await danStream.close();
        }
    });

    it('inchide conexiunile la stergerea proiectului si la logout', async () => {
        const anaStream = await openStream(ana, projectId);
        const danStream = await openStream(dan, projectId);

        // Logout-ul lui Dan ii inchide doar lui conexiunea
        expect((await as(dan).post('/auth/logout')).status).toBe(204);
        await danStream.closed;
        expect(danStream.isClosed()).toBe(true);
        expect(anaStream.isClosed()).toBe(false);

        // Stergerea proiectului inchide si conexiunea Anei
        expect((await as(ana).delete(`/projects/${projectId}/delete`)).status).toBe(204);
        await anaStream.closed;
        expect(anaStream.isClosed()).toBe(true);

        await delay(50);
        expect(getConnectionCount()).toBe(0);
    });
});
