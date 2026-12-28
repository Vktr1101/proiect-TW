import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import 'dotenv/config';
import { readToken } from './auth.js';
import { ApiError } from './errors.js';

const MINUTE = 60 * 1000;

const limitFrom = (value, fallback) => (Number(value) > 0 ? Number(value) : fallback);

const createLimiter = (options) => rateLimit({
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res, next) => next(
        new ApiError(429, 'TOO_MANY_REQUESTS', 'Prea multe cereri! Incearca din nou mai tarziu.')
    ),
    ...options
});

// Pentru toate rutele din /api. Numaram pe utilizator, nu pe IP, ca cei din aceeasi retea
// sa nu se blocheze intre ei. Un flux SSE se numara o singura data, la deschidere.
export const apiLimiter = createLimiter({
    windowMs: MINUTE,
    limit: limitFrom(process.env.API_RATE_LIMIT, 300),
    keyGenerator: (req) => {
        const payload = readToken(req);
        return payload ? `user:${payload.id}` : ipKeyGenerator(req.ip);
    }
});

// Pentru login, pe IP. Un login foloseste doua cereri: plecarea spre Google si intoarcerea
export const loginLimiter = createLimiter({
    windowMs: 15 * MINUTE,
    limit: limitFrom(process.env.LOGIN_RATE_LIMIT, 60)
});
