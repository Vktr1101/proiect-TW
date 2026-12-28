import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import session from 'express-session';
import cookieParser from 'cookie-parser';
import passport from 'passport';
import 'dotenv/config';
import { db } from './models/index.js';
import router from './routes/index.js';
import { errorHandler, notFoundHandler } from './config/errors.js';
import { apiLimiter } from './config/rateLimit.js';

const app = express();
const PORT = process.env.PORT || 3000;

// Headere de securitate pe toate raspunsurile
app.use(helmet());
app.use(cors({
    origin: process.env.ORIGIN_SITE,
    credentials: true,
    allowedHeaders: [
        "Content-Type",
        // "Authorization",
        // "Access-Control-Allow-Methods",
        // "Access-Control-Request-Headers",
        // "Access-Control-Allow-Origin"
    ],
    methods: [
        "GET",
        "POST",
        "PUT",
        "PATCH",
        "DELETE",
    ]
}));

// Sesiunea e folosita doar in timpul login-ului cu Google (verificarea "state")
// Dupa login, utilizatorul este recunoscut dupa JWT-ul din cookie
app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        maxAge: 10 * 60 * 1000
    }
}));
app.use(express.json());
app.use(cookieParser());

app.use(passport.initialize());

app.get("/reset", async (req, res) => {
    try {
        await db.sync({
            // alter: true,
            force: true
        })
        return res.status(200).send("Baza de date a fost resetata cu succes!");
    } catch (err) {
        console.log(err);
        return res.status(500).send(`Eroare la resetarea bazei de date: ${err}!`);
    }
});

app.use("/api", apiLimiter, router);

// Raman ultimele, dupa toate rutele
app.use(notFoundHandler);
app.use(errorHandler);

app.listen(PORT, () => {
    console.log(`Serverul ruleaza la: http://localhost:${PORT}`);
});

// Folosit de teste
export default app;
