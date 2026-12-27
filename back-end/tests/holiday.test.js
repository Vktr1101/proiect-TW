import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearHolidayCache } from '../controllers/holiday.js';
import { anonymous, as, createUser, resetDb } from './helpers.js';

let ana;

beforeEach(async () => {
    await resetDb();
    clearHolidayCache();
    ana = await createUser('Ana');
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe('sarbatori legale (Nager.Date)', () => {
    it('cere autentificare si valideaza anul', async () => {
        expect((await anonymous().get('/api/holidays/2026')).status).toBe(401);
        expect((await as(ana).get('/holidays/abc')).status).toBe(400);
        expect((await as(ana).get('/holidays/1999')).status).toBe(400);
        expect((await as(ana).get('/holidays/2101')).status).toBe(400);
    });

    it('returneaza sarbatorile si foloseste cache-ul la a doua cerere', async () => {
        const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
            ok: true,
            json: async () => [
                { date: '2026-01-01', localName: 'Anul Nou', name: 'New Year\'s Day', extra: true },
                { date: '2026-12-01', localName: 'Ziua Nationala' }
            ]
        });

        const first = await as(ana).get('/holidays/2026');
        expect(first.status).toBe(200);
        expect(first.body).toEqual({
            year: 2026,
            country: 'RO',
            available: true,
            cached: false,
            holidays: [
                { date: '2026-01-01', localName: 'Anul Nou', name: 'New Year\'s Day' },
                { date: '2026-12-01', localName: 'Ziua Nationala', name: 'Ziua Nationala' }
            ]
        });

        const second = await as(ana).get('/holidays/2026');
        expect(second.status).toBe(200);
        expect(second.body.cached).toBe(true);
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('degradeaza gratios la eroare HTTP, raspuns invalid sau timeout (nu blocheaza clientul)', async () => {
        const fetchMock = vi.spyOn(globalThis, 'fetch');

        fetchMock.mockResolvedValueOnce({ ok: false, status: 503 });
        const httpErr = await as(ana).get('/holidays/2026');
        expect(httpErr.status).toBe(200);
        expect(httpErr.body).toMatchObject({ year: 2026, available: false, holidays: [] });

        fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({ gresit: true }) });
        const badShape = await as(ana).get('/holidays/2026');
        expect(badShape.status).toBe(200);
        expect(badShape.body).toMatchObject({ available: false, holidays: [] });

        fetchMock.mockResolvedValueOnce({ ok: true, json: async () => [{ rau: 1 }] });
        const badItems = await as(ana).get('/holidays/2026');
        expect(badItems.status).toBe(200);
        expect(badItems.body).toMatchObject({ available: false, holidays: [] });

        fetchMock.mockRejectedValueOnce(Object.assign(new Error('Aborted'), { name: 'AbortError' }));
        const timeout = await as(ana).get('/holidays/2026');
        expect(timeout.status).toBe(200);
        expect(timeout.body).toMatchObject({ available: false, holidays: [] });
        expect(fetchMock).toHaveBeenCalledTimes(4);
    });
});
