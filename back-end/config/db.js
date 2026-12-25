import { Sequelize } from 'sequelize';
import 'dotenv/config';


const db = new Sequelize(process.env.DB_NAME, process.env.DB_USER, process.env.DB_PASS, {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT) || 3306,
    dialect: 'mysql',
    // Necesar pentru autentificarea MySQL 8+ fara TLS; potrivit doar pentru o baza locala
    dialectOptions: { allowPublicKeyRetrieval: true },
    define: {
      charset: "utf8",
      collate: "utf8_general_ci",
      timestamps: true
    }
});

export default db;