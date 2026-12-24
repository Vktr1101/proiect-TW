import { DataTypes } from 'sequelize';
import db from '../config/db.js';

// Contul se creeaza la primul login cu Google, deci nu exista parola
const User = db.define('User', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    googleSub: {
        type: DataTypes.STRING(191),
        allowNull: false
    },
    email: {
        type: DataTypes.STRING(191),
        allowNull: false,
        validate: { isEmail: true }
    },
    name: {
        type: DataTypes.STRING(100),
        allowNull: false,
        validate: { notEmpty: true }
    }
}, {
    tableName: 'users',
    indexes: [
        { name: 'uq_users_google_sub', unique: true, fields: ['googleSub'] },
        { name: 'uq_users_email', unique: true, fields: ['email'] }
    ]
});

export default User;
