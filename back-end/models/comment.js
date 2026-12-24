import { DataTypes } from 'sequelize';
import db from '../config/db.js';

const Comment = db.define('Comment', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    taskId: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    authorId: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    body: {
        type: DataTypes.TEXT,
        allowNull: false,
        validate: { notEmpty: true }
    }
}, {
    tableName: 'comments',
    indexes: [
        { name: 'idx_comments_task_created', fields: ['taskId', 'createdAt'] },
        { name: 'idx_comments_author', fields: ['authorId'] }
    ]
});

export default Comment;
