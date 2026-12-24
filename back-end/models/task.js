import { DataTypes } from 'sequelize';
import db from '../config/db.js';

export const TASK_STATUSES = ['TODO', 'IN_PROGRESS', 'BLOCKED', 'IN_REVIEW', 'DONE'];
export const TASK_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH'];

const Task = db.define('Task', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    boardId: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    title: {
        type: DataTypes.STRING(200),
        allowNull: false,
        validate: { notEmpty: true }
    },
    description: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    status: {
        type: DataTypes.ENUM(...TASK_STATUSES),
        allowNull: false,
        defaultValue: 'TODO'
    },
    priority: {
        type: DataTypes.ENUM(...TASK_PRIORITIES),
        allowNull: false,
        defaultValue: 'MEDIUM'
    },
    dueDate: {
        type: DataTypes.DATEONLY,
        allowNull: true
    },
    assigneeId: {
        type: DataTypes.INTEGER,
        allowNull: true
    },
    createdById: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    // Motivul ultimei tranzitii care cere unul (blocare, respingere, redeschidere)
    statusReason: {
        type: DataTypes.STRING(500),
        allowNull: true
    },
    // Creste la fiecare modificare; o editare facuta pe o versiune veche este respinsa
    version: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 1
    }
}, {
    tableName: 'tasks',
    indexes: [
        { name: 'idx_tasks_board_status', fields: ['boardId', 'status'] },
        { name: 'idx_tasks_board_due_date', fields: ['boardId', 'dueDate'] },
        { name: 'idx_tasks_assignee', fields: ['assigneeId'] },
        { name: 'idx_tasks_created_by', fields: ['createdById'] }
    ]
});

export default Task;
