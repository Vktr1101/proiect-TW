import { DataTypes } from 'sequelize';
import db from '../config/db.js';

// Istoricul schimbarilor: randurile se adauga, nu se modifica (de aceea nu are updatedAt)
const ActivityEvent = db.define('ActivityEvent', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    projectId: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    // Fara cheie externa, ca istoricul sa ramana dupa stergerea sarcinii
    taskId: {
        type: DataTypes.INTEGER,
        allowNull: true
    },
    actorId: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    type: {
        type: DataTypes.STRING(50),
        allowNull: false
    },
    payload: {
        type: DataTypes.JSON,
        allowNull: true
    }
}, {
    tableName: 'activity_events',
    updatedAt: false,
    indexes: [
        { name: 'idx_activity_project', fields: ['projectId', 'id'] },
        { name: 'idx_activity_task', fields: ['taskId', 'id'] },
        { name: 'idx_activity_actor', fields: ['actorId'] }
    ]
});

export default ActivityEvent;
