import { ActivityEvent, User } from '../models/index.js';

// Tranzactia este obligatorie: istoricul se salveaza odata cu modificarea sau deloc
const logEvent = (transaction, { projectId, taskId = null, actorId, type, payload = null }) =>
    ActivityEvent.create({ projectId, taskId, actorId, type, payload }, { transaction });

const getTaskHistory = async (req, res) => {
    const events = await ActivityEvent.findAll({
        where: { projectId: req.project.id, taskId: req.task.id },
        include: [{ model: User, as: 'actor', attributes: ['id', 'name', 'email'] }],
        order: [['id', 'ASC']]
    });

    return res.status(200).json(events.map((event) => ({
        id: event.id,
        projectId: event.projectId,
        taskId: event.taskId,
        type: event.type,
        payload: event.payload,
        actor: event.actor
            ? { id: event.actor.id, name: event.actor.name, email: event.actor.email }
            : null,
        createdAt: event.createdAt
    })));
};

export default { logEvent, getTaskHistory };
