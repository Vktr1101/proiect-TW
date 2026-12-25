import mysql from 'mysql2/promise';
import 'dotenv/config';

// Creeaza baza de test, daca nu exista
export default async () => {
    const connection = await mysql.createConnection({
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT) || 3306,
        user: process.env.DB_USER,
        password: process.env.DB_PASS,
        allowPublicKeyRetrieval: true
    });
    await connection.query('CREATE DATABASE IF NOT EXISTS tw_db_test CHARACTER SET utf8 COLLATE utf8_general_ci');
    await connection.end();
};
