import { ApiError } from '../config/errors.js';

const HOLIDAY_TIMEOUT_MS = 3000;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MIN_YEAR = 2000;
const MAX_YEAR = 2100;

const cache = new Map();

export const clearHolidayCache = () => cache.clear();

const parseYear = (raw) => {
    if (!/^\d{4}$/.test(raw)) {
        return null;
    }
    const year = Number(raw);
    return year >= MIN_YEAR && year <= MAX_YEAR ? year : null;
};

const normalizeHolidays = (data) => {
    if (!Array.isArray(data)) {
        return null;
    }
    const items = data
        .filter((item) => item && typeof item.date === 'string' && typeof item.localName === 'string')
        .map((item) => ({
            date: item.date,
            localName: item.localName,
            name: typeof item.name === 'string' ? item.name : item.localName
        }));
    // Daca serviciul a intors un array cu date invalide, tratam raspunsul ca nevalid
    if (data.length > 0 && items.length === 0) {
        return null;
    }
    return items;
};

const getByYear = async (req, res) => {
    const year = parseYear(req.params.year);
    if (year === null) {
        throw new ApiError(400, 'VALIDATION_ERROR', `Anul trebuie sa fie intre ${MIN_YEAR} si ${MAX_YEAR}!`);
    }

    const cached = cache.get(year);
    if (cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) {
        return res.status(200).json({
            year,
            country: 'RO',
            available: true,
            cached: true,
            holidays: cached.holidays
        });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), HOLIDAY_TIMEOUT_MS);

    try {
        const response = await fetch(`https://date.nager.at/api/v3/PublicHolidays/${year}/RO`, {
            signal: controller.signal
        });
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }
        const holidays = normalizeHolidays(await response.json());
        if (!holidays) {
            throw new Error('Raspuns invalid de la Nager.Date');
        }
        cache.set(year, { holidays, cachedAt: Date.now() });
        return res.status(200).json({
            year,
            country: 'RO',
            available: true,
            cached: false,
            holidays
        });
    } catch (err) {
        console.log('Nu am putut citi sarbatorile de la Nager.Date:', err.message);
        return res.status(200).json({
            year,
            country: 'RO',
            available: false,
            cached: false,
            holidays: []
        });
    } finally {
        clearTimeout(timer);
    }
};

export default { getByYear };
