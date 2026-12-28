import express from 'express';
import passport from 'passport';
import { googleConfigured, readToken, setLoginCookie, clearLoginCookie, requireAuth } from '../config/auth.js';
import { disconnectUser } from '../config/events.js';
import { loginLimiter } from '../config/rateLimit.js';

const router = express.Router();

// Cat asteptam raspunsul Google inainte sa renuntam
const GOOGLE_TIMEOUT = 5 * 1000;

const requireGoogle = (req, res, next) => {
    if (!googleConfigured) {
        return res.status(503).json({
            error: { code: 'GOOGLE_NOT_CONFIGURED', message: 'Lipsesc cheile Google din .env!' }
        });
    }
    return next();
};

// Pasul 1: trimitem utilizatorul la Google
router.get('/google', loginLimiter, requireGoogle, passport.authenticate('google', { session: false }));

// Pasul 2: Google il trimite inapoi aici
router.get('/google/callback', loginLimiter, requireGoogle, (req, res, next) => {
    let finished = false;

    const finish = (err, user) => {
        // Fara "code" in adresa, passport raspunde singur, cu un redirect catre Google
        if (finished || res.headersSent) {
            return;
        }
        finished = true;
        clearTimeout(timer);

        if (err || !user) {
            if (err) {
                console.log('Eroare la login-ul cu Google:', err.message);
            }
            return res.redirect(`${process.env.ORIGIN_SITE}/login?error=google`);
        }
        setLoginCookie(res, user);
        return res.redirect(process.env.ORIGIN_SITE);
    };

    const timer = setTimeout(() => finish(new Error('Google nu a raspuns la timp')), GOOGLE_TIMEOUT);
    passport.authenticate('google', { session: false }, finish)(req, res, next);
});

router.get('/me', requireAuth, (req, res) => {
    const { id, email, name } = req.user;
    return res.status(200).json({ id, email, name });
});

router.post('/logout', (req, res) => {
    const payload = readToken(req);
    if (payload) {
        disconnectUser(payload.id);
    }
    clearLoginCookie(res);
    return res.status(204).end();
});

export default router;
