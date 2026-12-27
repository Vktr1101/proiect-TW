import { Op } from 'sequelize';
import { z } from 'zod';
import { db, Board, Project, ProjectMember, Task, User } from '../models/index.js';
import { PROJECT_ROLES } from '../models/projectMember.js';
import { ApiError } from '../config/errors.js';
import { disconnectMember, emitProjectEvent } from '../config/events.js';
import { parseId } from '../config/validation.js';
import { lockProject } from './project.js';
import activity from './activity.js';

const roleSchema = z.enum(PROJECT_ROLES, `Rolul trebuie sa fie ${PROJECT_ROLES.join(' sau ')}`);

const addSchema = z.strictObject({
    email: z.string('Emailul este obligatoriu').trim().pipe(z.email('Emailul nu este valid')),
    role: roleSchema.default('MEMBER')
});

const updateSchema = z.strictObject({ role: roleSchema });

const toResponse = (membership, user) => ({
    userId: user.id,
    name: user.name,
    email: user.email,
    role: membership.role,
    joinedAt: membership.createdAt
});

// Un proiect strain primeste acelasi raspuns ca unul inexistent,
// ca sa nu dezvaluim ca exista
export const requireMember = async (req, res, next) => {
    const projectId = parseId(req.params.projectId);
    const membership = projectId && await ProjectMember.findOne({
        where: { projectId, userId: req.user.id },
        include: { model: Project, as: 'project' }
    });
    if (!membership) {
        throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Proiectul nu exista!');
    }
    req.membership = membership;
    req.project = membership.project;
    return next();
};

// Se pune dupa requireMember
export const requireManager = (req, res, next) => {
    if (req.membership.role !== 'MANAGER') {
        throw new ApiError(403, 'FORBIDDEN', 'Doar un manager poate face asta!');
    }
    return next();
};

const findMembership = async (req, transaction) => {
    const userId = parseId(req.params.userId);
    const membership = userId && await ProjectMember.findOne({
        where: { projectId: req.project.id, userId },
        include: { model: User, as: 'user' },
        transaction
    });
    if (!membership) {
        throw new ApiError(404, 'MEMBER_NOT_FOUND', 'Membrul nu exista in proiect!');
    }
    return membership;
};

// Se apeleaza dupa lockProject, altfel doi manageri s-ar putea scoate reciproc
const assertNotLastManager = async (membership, transaction) => {
    if (membership.role !== 'MANAGER') {
        return;
    }
    const managers = await ProjectMember.count({
        where: { projectId: membership.projectId, role: 'MANAGER' },
        transaction
    });
    if (managers <= 1) {
        throw new ApiError(409, 'LAST_MANAGER', 'Proiectul trebuie sa aiba cel putin un manager!');
    }
};

const getAll = async (req, res) => {
    const memberships = await ProjectMember.findAll({
        where: { projectId: req.project.id },
        include: { model: User, as: 'user' },
        order: [[{ model: User, as: 'user' }, 'name', 'ASC'], ['userId', 'ASC']]
    });
    return res.status(200).json(memberships.map((membership) => toResponse(membership, membership.user)));
};

const add = async (req, res) => {
    const { email, role } = addSchema.parse(req.body);

    const user = await User.findOne({ where: { email } });
    if (!user) {
        throw new ApiError(404, 'USER_NOT_FOUND', 'Persoana trebuie sa se autentifice o data inainte de a fi adaugata!');
    }

    const membership = await db.transaction(async (transaction) => {
        await lockProject(req.project.id, transaction);
        const [created, isNew] = await ProjectMember.findOrCreate({
            where: { projectId: req.project.id, userId: user.id },
            defaults: { role },
            transaction
        });
        if (!isNew) {
            throw new ApiError(409, 'ALREADY_MEMBER', 'Persoana este deja in proiect!');
        }
        await activity.logEvent(transaction, {
            projectId: req.project.id,
            actorId: req.user.id,
            type: 'MEMBER_ADDED',
            payload: { userId: user.id, name: user.name, role }
        });
        return created;
    });
    const response = toResponse(membership, user);
    emitProjectEvent(req.project.id, 'MEMBER_ADDED', response);
    return res.status(201).json(response);
};

const updateRole = async (req, res) => {
    const { role } = updateSchema.parse(req.body);

    const { membership, changed } = await db.transaction(async (transaction) => {
        await lockProject(req.project.id, transaction);
        const current = await findMembership(req, transaction);
        if (current.role === role) {
            return { membership: current, changed: false };
        }

        await assertNotLastManager(current, transaction);
        const from = current.role;
        await current.update({ role }, { transaction });
        await activity.logEvent(transaction, {
            projectId: req.project.id,
            actorId: req.user.id,
            type: 'MEMBER_ROLE_CHANGED',
            payload: { userId: current.userId, name: current.user.name, from, to: role }
        });
        return { membership: current, changed: true };
    });
    const response = toResponse(membership, membership.user);
    if (changed) {
        emitProjectEvent(req.project.id, 'MEMBER_ROLE_CHANGED', response);
    }
    return res.status(200).json(response);
};

const remove = async (req, res) => {
    const removedUserId = await db.transaction(async (transaction) => {
        await lockProject(req.project.id, transaction);
        const membership = await findMembership(req, transaction);
        await assertNotLastManager(membership, transaction);

        const unfinishedTasks = await Task.count({
            where: { assigneeId: membership.userId, status: { [Op.ne]: 'DONE' } },
            include: { model: Board, as: 'board', where: { projectId: req.project.id } },
            transaction
        });
        if (unfinishedTasks > 0) {
            throw new ApiError(409, 'MEMBER_HAS_TASKS', 'Reasigneaza intai sarcinile neterminate ale membrului!', { unfinishedTasks });
        }

        await membership.destroy({ transaction });
        await activity.logEvent(transaction, {
            projectId: req.project.id,
            actorId: req.user.id,
            type: 'MEMBER_REMOVED',
            payload: { userId: membership.userId, name: membership.user.name }
        });
        return membership.userId;
    });
    // Inchidem fluxul SSE al membrului scos inainte de a anunta ceilalti membri (I7)
    disconnectMember(req.project.id, removedUserId);
    emitProjectEvent(req.project.id, 'MEMBER_REMOVED', { userId: removedUserId });
    return res.status(204).end();
};

export default { getAll, add, updateRole, remove };
