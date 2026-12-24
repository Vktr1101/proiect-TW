import { DataTypes } from 'sequelize';
import db from '../config/db.js';
import { TASK_STATUSES } from './task.js';

// O coloana reprezinta o stare; fiecare panou are cate una pentru fiecare stare
const BoardColumn = db.define('BoardColumn', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    boardId: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    status: {
        type: DataTypes.ENUM(...TASK_STATUSES),
        allowNull: false
    },
    title: {
        type: DataTypes.STRING(60),
        allowNull: false,
        validate: { notEmpty: true }
    },
    position: {
        type: DataTypes.INTEGER,
        allowNull: false
    }
}, {
    tableName: 'board_columns',
    indexes: [
        { name: 'uq_board_columns_status', unique: true, fields: ['boardId', 'status'] }
    ]
});

export default BoardColumn;
