import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../server.js';
import { TOKEN_COOKIE } from '../config/auth.js';
import { db, User } from '../models/index.js';

export const resetDb = async () => {
    if (!db.config.database.endsWith('_test')) {
        throw new Error('Testele ruleaza doar pe o baza al carei nume se termina in _test');
    }
    db.options.logging = false;
    await db.sync({ force: true });
};

export const createUser = (name) => User.create({
    googleSub: `test-${name}`,
    email: `${name.toLowerCase()}@test.ro`,
    name
});

// Trimite cereri in numele unui utilizator, cu un cookie semnat ca la login
export const as = (user) => {
    const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: 60 });
    const send = (method) => (url, body) =>
        request(app)[method](`/api${url}`).set('Cookie', `${TOKEN_COOKIE}=${token}`).send(body);
    return { get: send('get'), post: send('post'), patch: send('patch'), delete: send('delete') };
};

export const anonymous = () => request(app);
