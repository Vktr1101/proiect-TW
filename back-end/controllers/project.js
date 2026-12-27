import { z } from 'zod';
import { db, Project, ProjectMember } from '../models/index.js';
import { ApiError } from '../config/errors.js';
import { disconnectProject, emitProjectEvent } from '../config/events.js';
import { requiredText, optionalText } from '../config/validation.js';
import activity from './activity.js';

const createSchema = z.strictObject({
    name: requiredText(120),
    description: optionalText(5000)
});

const updateSchema = createSchema.partial().refine(
    (data) => Object.keys(data).length > 0,
    'Trimite cel putin un camp de modificat'
);

const toResponse = (project, role) => ({
    id: project.id,
    name: project.name,
    description: project.description,
    role,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt
});

// Blocheaza proiectul pana la finalul tranzactiei, ca modificarile lui sa se faca pe rand
export const lockProject = async (projectId, transaction) => {
    const project = await Project.findByPk(projectId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!project) {
        throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Proiectul nu exista!');
    }
    return project;
};

// Doar proiectele in care utilizatorul este membru
const getAll = async (req, res) => {
    const memberships = await ProjectMember.findAll({
        where: { userId: req.user.id },
        include: { model: Project, as: 'project' },
        order: [[{ model: Project, as: 'project' }, 'name', 'ASC'], ['projectId', 'ASC']]
    });
    return res.status(200).json(memberships.map(({ project, role }) => toResponse(project, role)));
};

const getById = async (req, res) => res.status(200).json(toResponse(req.project, req.membership.role));

// Cine creeaza proiectul devine manager
const create = async (req, res) => {
    const data = createSchema.parse(req.body);

    const project = await db.transaction(async (transaction) => {
        const created = await Project.create({ ...data, createdById: req.user.id }, { transaction });
        await ProjectMember.create(
            { projectId: created.id, userId: req.user.id, role: 'MANAGER' },
            { transaction }
        );
        await activity.logEvent(transaction, {
            projectId: created.id,
            actorId: req.user.id,
            type: 'PROJECT_CREATED',
            payload: { name: created.name }
        });
        return created;
    });
    return res.status(201).json(toResponse(project, 'MANAGER'));
};

const update = async (req, res) => {
    const data = updateSchema.parse(req.body);

    const project = await db.transaction(async (transaction) => {
        const current = await lockProject(req.project.id, transaction);
        await current.update(data, { transaction });
        await activity.logEvent(transaction, {
            projectId: current.id,
            actorId: req.user.id,
            type: 'PROJECT_UPDATED',
            payload: data
        });
        return current;
    });
    const response = toResponse(project, req.membership.role);
    emitProjectEvent(project.id, 'PROJECT_UPDATED', { id: response.id, name: response.name, description: response.description });
    return res.status(200).json(response);
};

// Sterge si membrii, panourile, sarcinile si istoricul (ON DELETE CASCADE)
const remove = async (req, res) => {
    await req.project.destroy();
    disconnectProject(req.project.id);
    return res.status(204).end();
};

export default { getAll, getById, create, update, remove };
