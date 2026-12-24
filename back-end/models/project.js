import { DataTypes } from 'sequelize';
import db from '../config/db.js';

const Project = db.define('Project', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    name: {
        type: DataTypes.STRING(120),
        allowNull: false,
        validate: { notEmpty: true }
    },
    description: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    createdById: {
        type: DataTypes.INTEGER,
        allowNull: false
    }
}, {
    tableName: 'projects',
    indexes: [
        { name: 'idx_projects_created_by', fields: ['createdById'] }
    ]
});

export default Project;
