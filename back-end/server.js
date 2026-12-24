import express from 'express';
import cors from 'cors';
import 'dotenv/config';
import { db } from './models/index.js';

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;

app.get("/reset", async (req, res) => {
    try {
        await db.sync({
            alter: true,
            force: true
        })
        return res.status(200).send("Baza de date a fost resetata cu succes!");
    } catch (err) {
        console.log(err);
        return res.status(500).send(`Eroare la resetarea bazei de date: ${err}!`);
    }
})

// app.use("/api", router);

app.listen(PORT, () => {
    console.log(`Back-ul ruleaza la: http://localhost:${PORT}`);
})