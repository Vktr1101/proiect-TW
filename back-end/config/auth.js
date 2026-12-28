import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import jwt from 'jsonwebtoken';
import 'dotenv/config';
import { User } from '../models/index.js';

export const TOKEN_COOKIE = 'token';

// Cat timp ramane utilizatorul logat, in milisecunde
// Daca COOKIE_AGE lipseste sau nu este un numar pozitiv, folosim 24 de ore
const DEFAULT_LOGIN_AGE = 24 * 60 * 60 * 1000;
const cookieAge = Number(process.env.COOKIE_AGE);
const LOGIN_AGE = cookieAge > 0 ? cookieAge : DEFAULT_LOGIN_AGE;

// Aceleasi optiuni la creare si la stergere, altfel browserul nu sterge cookie-ul
const cookieOptions = {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production'
};

export const googleConfigured = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

// Baza de date (utf8) nu accepta emoji-uri, deci le eliminam din nume
const cleanName = (name) => (name || '').replace(/[\u{10000}-\u{10FFFF}]/gu, '').trim().slice(0, 100);

const findOrCreateUser = async (profile) => {
    const email = profile.emails?.[0];
    if (!email?.value || email.verified !== true) {
        return null;
    }

    // Cautam dupa id-ul Google, pentru ca emailul unui cont se poate schimba
    const [user] = await User.findOrCreate({
        where: { googleSub: profile.id },
        defaults: {
            email: email.value,
            name: cleanName(profile.displayName) || email.value.slice(0, 100)
        }
    });
    return user;
};

// Fara chei Google, serverul porneste totusi, dar login-ul raspunde cu 503
if (googleConfigured) {
    passport.use(new GoogleStrategy({
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: process.env.GOOGLE_CALLBACK_URL,
        scope: ['openid', 'email', 'profile'],
        state: true,
        pkce: true
    }, async (accessToken, refreshToken, profile, done) => {
        try {
            const user = await findOrCreateUser(profile);
            return done(null, user || false);
        } catch (err) {
            return done(err);
        }
    }));
}

export const setLoginCookie = (res, user) => {
    const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, {
        expiresIn: Math.floor(LOGIN_AGE / 1000) // JWT masoara in secunde
    });
    res.cookie(TOKEN_COOKIE, token, { ...cookieOptions, maxAge: LOGIN_AGE }); // cookie-ul, in milisecunde
};

export const clearLoginCookie = (res) => {
    res.clearCookie(TOKEN_COOKIE, cookieOptions);
};

// Datele din token sau null, daca token-ul lipseste, a expirat ori este falsificat
export const readToken = (req) => {
    try {
        return jwt.verify(req.cookies[TOKEN_COOKIE], process.env.JWT_SECRET, { algorithms: ['HS256'] });
    } catch {
        return null;
    }
};

// Se pune inaintea rutelor protejate; utilizatorul ajunge in req.user
export const requireAuth = async (req, res, next) => {
    const unauthorized = () => res.status(401).json({
        error: { code: 'UNAUTHENTICATED', message: 'Trebuie sa fii autentificat!' }
    });

    const payload = readToken(req);
    if (!payload) {
        return unauthorized();
    }

    const user = await User.findByPk(payload.id);
    if (!user) {
        return unauthorized();
    }
    req.user = user;
    return next();
};