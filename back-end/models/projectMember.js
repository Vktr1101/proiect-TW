import { DataTypes } from 'sequelize';
import db from '../config/db.js';

export const PROJECT_ROLES = ['MANAGER', 'MEMBER'];

const ProjectMember = db.define('ProjectMember', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    projectId: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    userId: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    role: {
        type: DataTypes.ENUM(...PROJECT_ROLES),
        allowNull: false,
        defaultValue: 'MEMBER'
    }
}, {
    tableName: 'project_members',
    indexes: [
        { name: 'uq_project_members', unique: true, fields: ['projectId', 'userId'] },
        { name: 'idx_project_members_user', fields: ['userId'] }
    ]
});

export default ProjectMember;
