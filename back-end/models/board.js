import { DataTypes } from 'sequelize';
import db from '../config/db.js';

const Board = db.define('Board', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    projectId: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    name: {
        type: DataTypes.STRING(120),
        allowNull: false,
        validate: { notEmpty: true }
    }
}, {
    tableName: 'boards',
    indexes: [
        { name: 'uq_boards_project_name', unique: true, fields: ['projectId', 'name'] }
    ]
});

export default Board;
