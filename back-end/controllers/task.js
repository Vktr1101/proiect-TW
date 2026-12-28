import { Op } from 'sequelize';
import { z } from 'zod';
import { db, Board, Project, ProjectMember, Task, User } from '../models/index.js';
import { TASK_PRIORITIES, TASK_STATUSES } from '../models/task.js';
import { ApiError } from '../config/errors.js';
import { emitProjectEvent } from '../config/events.js';
import { evaluateTransition } from '../config/transitions.js';
import { dateSchema, idSchema, optionalText, parseId, requiredText } from '../config/validation.js';
import { lockProject } from './project.js';
import activity from './activity.js';

const USER_ATTRS = ['id', 'name', 'email'];
const BOARD_ATTRS = ['id', 'name', 'projectId'];

const userInclude = (as) => ({ model: User, as, attributes: USER_ATTRS });
const taskIncludes = [
    { model: Board, as: 'board', attributes: BOARD_ATTRS },
    userInclude('assignee'),
    userInclude('creator')
];

const SORT_FIELDS = ['createdAt', 'updatedAt', 'dueDate', 'priority', 'title', 'status'];

const createSchema = z.strictObject({
    title: requiredText(200),
    description: optionalText(5000),
    priority: z.enum(TASK_PRIORITIES, `Prioritatea trebuie sa fie una din: ${TASK_PRIORITIES.join(', ')}`).default('MEDIUM'),
    dueDate: dateSchema.nullable().optional(),
    assigneeId: idSchema.nullable().optional()
});

const updateSchema = z.strictObject({
    version: idSchema,
    title: requiredText(200).optional(),
    description: optionalText(5000),
    priority: z.enum(TASK_PRIORITIES, `Prioritatea trebuie sa fie una din: ${TASK_PRIORITIES.join(', ')}`).optional(),
    dueDate: dateSchema.nullable().optional(),
    assigneeId: idSchema.nullable().optional()
}).refine(
    (data) => Object.keys(data).some((key) => key !== 'version'),
    'Trimite cel putin un camp de modificat pe langa version'
);

const changeStatusSchema = z.strictObject({
    status: z.enum(TASK_STATUSES, `Starea trebuie sa fie una din: ${TASK_STATUSES.join(', ')}`),
    version: idSchema,
    reason: optionalText(500)
});

const queryIdString = z.string()
    .refine((val) => parseId(val) !== null, 'Id-ul nu este valid')
    .transform((val) => Number(val));

const listQuerySchema = z.strictObject({
    boardId: queryIdString.optional(),
    status: z.enum(TASK_STATUSES, `Starea trebuie sa fie una din: ${TASK_STATUSES.join(', ')}`).optional(),
    priority: z.enum(TASK_PRIORITIES, `Prioritatea trebuie sa fie una din: ${TASK_PRIORITIES.join(', ')}`).optional(),
    assigneeId: z.union([z.literal('unassigned'), queryIdString]).optional(),
    q: optionalText(100),
    dueBefore: dateSchema.optional(),
    sort: z.enum(SORT_FIELDS, `Sortarea trebuie sa fie una din: ${SORT_FIELDS.join(', ')}`).default('createdAt'),
    order: z.string().transform((val) => val.toLowerCase())
        .pipe(z.enum(['asc', 'desc'], 'Ordinea trebuie sa fie asc sau desc'))
        .default('desc'),
    page: z.coerce.number('Pagina trebuie sa fie un numar')
        .int('Pagina trebuie sa fie un numar intreg')
        .min(1, 'Pagina trebuie sa fie cel putin 1')
        .default(1),
    limit: z.coerce.number('Limita trebuie sa fie un numar')
        .int('Limita trebuie sa fie un numar intreg')
        .min(1, 'Limita trebuie sa fie cel putin 1')
        .max(100, 'Limita este cel mult 100')
        .default(20)
});

export const formatTask = (task) => ({
    id: task.id,
    boardId: task.boardId,
    board: task.board ? { id: task.board.id, name: task.board.name } : undefined,
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    dueDate: task.dueDate,
    assigneeId: task.assigneeId,
    assignee: task.assignee ? { id: task.assignee.id, name: task.assignee.name, email: task.assignee.email } : null,
    createdById: task.createdById,
    creator: task.creator ? { id: task.creator.id, name: task.creator.name, email: task.creator.email } : undefined,
    statusReason: task.statusReason,
    version: task.version,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt
});

const findTaskWithDetails = (taskId, transaction) => Task.findByPk(taskId, {
    include: taskIncludes,
    transaction
});

// Sarcina straina sau inexistenta primesc acelasi 404, ca sa nu dezvaluim ca exista
export const requireTaskMember = async (req, res, next) => {
    const taskId = parseId(req.params.taskId);
    const task = taskId && await Task.findByPk(taskId, {
        include: [
            { model: Board, as: 'board', include: { model: Project, as: 'project' } },
            userInclude('assignee'),
            userInclude('creator')
        ]
    });
    const membership = task && await ProjectMember.findOne({
        where: { projectId: task.board.projectId, userId: req.user.id }
    });
    if (!task || !membership) {
        throw new ApiError(404, 'TASK_NOT_FOUND', 'Sarcina nu exista!');
    }
    req.task = task;
    req.board = task.board;
    req.project = task.board.project;
    req.membership = membership;
    return next();
};

const assertMemberOfProject = async (projectId, userId, transaction) => {
    const membership = await ProjectMember.findOne({
        where: { projectId, userId },
        transaction
    });
    if (!membership) {
        throw new ApiError(422, 'INVALID_ASSIGNEE', 'Responsabilul trebuie sa fie membru al proiectului!');
    }
};

const canEditTask = (task, membership, userId, data) => {
    if (membership.role === 'MANAGER') {
        return true;
    }

    const isOwner = task.createdById === userId || task.assigneeId === userId;
    const isChangingAssignee = data.assigneeId !== undefined && data.assigneeId !== task.assigneeId;

    // Un MEMBER isi poate asigna doar sieși o sarcina libera
    if (!isOwner) {
        const onlyFields = Object.keys(data).filter((key) => key !== 'version');
        return (
            task.assigneeId === null
            && onlyFields.length === 1
            && onlyFields[0] === 'assigneeId'
            && data.assigneeId === userId
        );
    }

    if (isChangingAssignee) {
        // Autorul sau responsabilul MEMBER nu poate asigna altora si nu poate lua sarcina altuia
        if (data.assigneeId === null) {
            return task.assigneeId === userId;
        }
        return data.assigneeId === userId && task.assigneeId === null;
    }

    return true;
};

const escapeLike = (text) => text.replace(/[\\%_]/g, '\\$&');

const getAll = async (req, res) => {
    const query = listQuerySchema.parse(req.query);

    const where = {};
    if (query.boardId !== undefined) {
        where.boardId = query.boardId;
    }
    if (query.status !== undefined) {
        where.status = query.status;
    }
    if (query.priority !== undefined) {
        where.priority = query.priority;
    }
    if (query.assigneeId === 'unassigned') {
        where.assigneeId = null;
    } else if (query.assigneeId !== undefined) {
        where.assigneeId = query.assigneeId;
    }
    if (query.dueBefore !== undefined) {
        where.dueDate = { [Op.lte]: query.dueBefore };
    }
    if (query.q) {
        const pattern = `%${escapeLike(query.q)}%`;
        where[Op.or] = [
            { title: { [Op.like]: pattern } },
            { description: { [Op.like]: pattern } }
        ];
    }

    const orderDir = query.order.toUpperCase();
    const { rows, count } = await Task.findAndCountAll({
        where,
        include: [
            {
                model: Board,
                as: 'board',
                attributes: BOARD_ATTRS,
                where: { projectId: req.project.id }
            },
            userInclude('assignee'),
            userInclude('creator')
        ],
        order: [[query.sort, orderDir], ['id', orderDir]],
        limit: query.limit,
        offset: (query.page - 1) * query.limit,
        distinct: true
    });

    return res.status(200).json({
        items: rows.map(formatTask),
        pagination: {
            page: query.page,
            limit: query.limit,
            total: count,
            totalPages: Math.ceil(count / query.limit)
        }
    });
};

const getById = async (req, res) => res.status(200).json(formatTask(req.task));

const create = async (req, res) => {
    const data = createSchema.parse(req.body);

    if (data.assigneeId && req.membership.role !== 'MANAGER' && data.assigneeId !== req.user.id) {
        throw new ApiError(403, 'FORBIDDEN', 'Doar un manager poate asigna sarcini altor membri!');
    }

    const task = await db.transaction(async (transaction) => {
        if (data.assigneeId) {
            // Aceeasi blocare ca la scoaterea unui membru, altfel ar putea fi scos chiar acum
            await lockProject(req.project.id, transaction);
            await assertMemberOfProject(req.project.id, data.assigneeId, transaction);
        }

        const created = await Task.create({
            boardId: req.board.id,
            title: data.title,
            description: data.description ?? null,
            priority: data.priority,
            dueDate: data.dueDate ?? null,
            assigneeId: data.assigneeId ?? null,
            createdById: req.user.id,
            status: 'TODO',
            version: 1
        }, { transaction });

        await activity.logEvent(transaction, {
            projectId: req.project.id,
            taskId: created.id,
            actorId: req.user.id,
            type: 'TASK_CREATED',
            payload: { title: created.title, boardId: created.boardId }
        });

        return findTaskWithDetails(created.id, transaction);
    });

    const response = formatTask(task);
    emitProjectEvent(req.project.id, 'TASK_CREATED', response);
    return res.status(201).json(response);
};

const update = async (req, res) => {
    const data = updateSchema.parse(req.body);
    const { version, ...fields } = data;

    const result = await db.transaction(async (transaction) => {
        // Prima operatie din tranzactie: citirile de dupa ea vad membrii actuali
        if (fields.assigneeId) {
            await lockProject(req.project.id, transaction);
        }

        const current = await Task.findByPk(req.task.id, { transaction });
        if (!current) {
            throw new ApiError(404, 'TASK_NOT_FOUND', 'Sarcina nu exista!');
        }

        if (!canEditTask(current, req.membership, req.user.id, data)) {
            throw new ApiError(403, 'FORBIDDEN', 'Nu ai dreptul sa modifici aceasta sarcina!');
        }

        if (fields.assigneeId !== undefined) {
            if (fields.assigneeId === null && current.status !== 'TODO') {
                throw new ApiError(422, 'ASSIGNEE_REQUIRED', 'O sarcina pornita trebuie sa aiba responsabil!');
            }
            if (fields.assigneeId !== null) {
                await assertMemberOfProject(req.project.id, fields.assigneeId, transaction);
            }
        }

        if (current.version !== version) {
            return { conflict: true };
        }

        const changes = {};
        for (const [key, value] of Object.entries(fields)) {
            if (value !== undefined && current[key] !== value) {
                changes[key] = value;
            }
        }

        if (Object.keys(changes).length === 0) {
            return { task: await findTaskWithDetails(current.id, transaction), changed: false };
        }

        const [affected] = await Task.update(
            { ...changes, version: version + 1 },
            { where: { id: current.id, version }, transaction }
        );
        if (affected === 0) {
            return { conflict: true };
        }

        await activity.logEvent(transaction, {
            projectId: req.project.id,
            taskId: current.id,
            actorId: req.user.id,
            type: 'TASK_UPDATED',
            payload: { changes, version: version + 1 }
        });

        return { task: await findTaskWithDetails(current.id, transaction), changed: true };
    });

    if (result.conflict) {
        // Citim versiunea curenta dupa incheierea tranzactiei, pentru a evita un snapshot vechi in REPEATABLE READ
        const latest = await findTaskWithDetails(req.task.id);
        if (!latest) {
            throw new ApiError(404, 'TASK_NOT_FOUND', 'Sarcina nu exista!');
        }
        throw new ApiError(409, 'VERSION_CONFLICT', 'Sarcina a fost modificata intre timp!', {
            task: formatTask(latest)
        });
    }

    const response = formatTask(result.task);
    if (result.changed) {
        emitProjectEvent(req.project.id, 'TASK_UPDATED', response);
    }
    return res.status(200).json(response);
};

const changeStatus = async (req, res) => {
    const { status: to, version, reason } = changeStatusSchema.parse(req.body);

    const result = await db.transaction(async (transaction) => {
        // Prima operatie din tranzactie, ca responsabilul sa nu fie scos din proiect chiar acum
        if (to === 'IN_PROGRESS') {
            await lockProject(req.project.id, transaction);
        }

        const current = await Task.findByPk(req.task.id, { transaction });
        if (!current) {
            throw new ApiError(404, 'TASK_NOT_FOUND', 'Sarcina nu exista!');
        }

        // Verificam versiunea inainte de tabel, astfel incat o cerere repetata primeste 409
        if (current.version !== version) {
            return { conflict: true };
        }

        const verdict = evaluateTransition({
            from: current.status,
            to,
            isManager: req.membership.role === 'MANAGER',
            isAssignee: current.assigneeId !== null && current.assigneeId === req.user.id,
            assigneeId: current.assigneeId,
            reason
        });
        if (!verdict.ok) {
            throw new ApiError(verdict.status, verdict.code, verdict.message);
        }
        // Responsabilul unei sarcini terminate poate fi scos din proiect, deci la redeschidere verificam din nou
        if (to === 'IN_PROGRESS') {
            await assertMemberOfProject(req.project.id, current.assigneeId, transaction);
        }

        const nextReason = verdict.rule.requiresReason ? verdict.reason : null;
        const [affected] = await Task.update(
            { status: to, statusReason: nextReason, version: version + 1 },
            { where: { id: current.id, version }, transaction }
        );
        if (affected === 0) {
            return { conflict: true };
        }

        await activity.logEvent(transaction, {
            projectId: req.project.id,
            taskId: current.id,
            actorId: req.user.id,
            type: 'TASK_STATUS_CHANGED',
            payload: { from: current.status, to, reason: verdict.reason, version: version + 1 }
        });

        return { task: await findTaskWithDetails(current.id, transaction) };
    });

    if (result.conflict) {
        const latest = await findTaskWithDetails(req.task.id);
        if (!latest) {
            throw new ApiError(404, 'TASK_NOT_FOUND', 'Sarcina nu exista!');
        }
        throw new ApiError(409, 'VERSION_CONFLICT', 'Sarcina a fost modificata intre timp!', {
            task: formatTask(latest)
        });
    }

    const response = formatTask(result.task);
    emitProjectEvent(req.project.id, 'TASK_STATUS_CHANGED', response);
    return res.status(200).json(response);
};

const remove = async (req, res) => {
    await db.transaction(async (transaction) => {
        const current = await Task.findByPk(req.task.id, { transaction });
        if (!current) {
            throw new ApiError(404, 'TASK_NOT_FOUND', 'Sarcina nu exista!');
        }
        await activity.logEvent(transaction, {
            projectId: req.project.id,
            taskId: current.id,
            actorId: req.user.id,
            type: 'TASK_DELETED',
            payload: { title: current.title, boardId: current.boardId }
        });
        await current.destroy({ transaction });
    });

    emitProjectEvent(req.project.id, 'TASK_DELETED', { id: req.task.id, boardId: req.task.boardId });
    return res.status(204).end();
};

export default { getAll, getById, create, update, changeStatus, remove };
