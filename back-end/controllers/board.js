import { Op } from 'sequelize';
import { z } from 'zod';
import { db, Board, BoardColumn, Project, ProjectMember } from '../models/index.js';
import { TASK_STATUSES } from '../models/task.js';
import { ApiError } from '../config/errors.js';
import { emitProjectEvent } from '../config/events.js';
import { requiredText, parseId } from '../config/validation.js';
import { lockProject } from './project.js';
import activity from './activity.js';

export const DEFAULT_COLUMN_TITLES = {
    TODO: 'De facut',
    IN_PROGRESS: 'In lucru',
    BLOCKED: 'Blocat',
    IN_REVIEW: 'In verificare',
    DONE: 'Gata'
};

const nameSchema = z.strictObject({
    name: requiredText(120)
});

const columnUpdateItemSchema = z.strictObject({
    status: z.enum(TASK_STATUSES, `Starea trebuie sa fie una din: ${TASK_STATUSES.join(', ')}`),
    title: requiredText(60).optional(),
    position: z.number('Pozitia trebuie sa fie un numar intreg')
        .int('Pozitia trebuie sa fie un numar intreg')
        .min(0, 'Pozitia nu poate fi negativa')
        .max(100, 'Pozitia este prea mare')
        .optional()
}).refine(
    (col) => col.title !== undefined || col.position !== undefined,
    'Trimite cel putin title sau position pentru fiecare coloana'
);

const updateColumnsSchema = z.strictObject({
    columns: z.array(columnUpdateItemSchema, 'Lista de coloane este obligatorie')
        .min(1, 'Trimite cel putin o coloana')
        .max(TASK_STATUSES.length, `Maximum ${TASK_STATUSES.length} coloane`)
        .refine(
            (cols) => new Set(cols.map((col) => col.status)).size === cols.length,
            'Nu poti trimite aceeasi stare de doua ori'
        )
        .refine(
            (cols) => {
                const positions = cols.map((col) => col.position).filter((pos) => pos !== undefined);
                return new Set(positions).size === positions.length;
            },
            'Pozitiile trimise trebuie sa fie diferite'
        )
});

const columnInclude = {
    model: BoardColumn,
    as: 'columns'
};

const columnOrder = [
    [{ model: BoardColumn, as: 'columns' }, 'position', 'ASC'],
    [{ model: BoardColumn, as: 'columns' }, 'id', 'ASC']
];

const formatColumn = (col) => ({
    id: col.id,
    status: col.status,
    title: col.title,
    position: col.position
});

const toResponse = (board, role) => ({
    id: board.id,
    projectId: board.projectId,
    name: board.name,
    ...(role ? { role } : {}),
    columns: (board.columns || [])
        .slice()
        .sort((a, b) => a.position - b.position || a.id - b.id)
        .map(formatColumn),
    createdAt: board.createdAt,
    updatedAt: board.updatedAt
});

// Panou strain sau inexistent primesc acelasi 404, ca sa nu dezvaluim ca exista
export const requireBoardMember = async (req, res, next) => {
    const boardId = parseId(req.params.boardId);
    const board = boardId && await Board.findByPk(boardId, {
        include: [
            columnInclude,
            { model: Project, as: 'project' }
        ]
    });
    const membership = board && await ProjectMember.findOne({
        where: { projectId: board.projectId, userId: req.user.id }
    });
    if (!board || !membership) {
        throw new ApiError(404, 'BOARD_NOT_FOUND', 'Panoul nu exista!');
    }
    req.board = board;
    req.project = board.project;
    req.membership = membership;
    return next();
};

const assertUniqueBoardName = async (projectId, name, transaction, excludeId = null) => {
    const where = excludeId
        ? { projectId, name, id: { [Op.ne]: excludeId } }
        : { projectId, name };
    const existing = await Board.findOne({ where, transaction });
    if (existing) {
        throw new ApiError(409, 'BOARD_EXISTS', 'Exista deja un panou cu acest nume in proiect!');
    }
};

const getAll = async (req, res) => {
    const boards = await Board.findAll({
        where: { projectId: req.project.id },
        include: [columnInclude],
        order: [['name', 'ASC'], ['id', 'ASC'], ...columnOrder]
    });
    return res.status(200).json(boards.map((board) => toResponse(board)));
};

const getById = async (req, res) => (
    res.status(200).json(toResponse(req.board, req.membership.role))
);

// Crearea panoului adauga automat cele 5 coloane si evenimentul din istoric
const create = async (req, res) => {
    const { name } = nameSchema.parse(req.body);

    const board = await db.transaction(async (transaction) => {
        await lockProject(req.project.id, transaction);
        await assertUniqueBoardName(req.project.id, name, transaction);

        const created = await Board.create(
            { projectId: req.project.id, name },
            { transaction }
        );
        await BoardColumn.bulkCreate(
            TASK_STATUSES.map((status, position) => ({
                boardId: created.id,
                status,
                title: DEFAULT_COLUMN_TITLES[status],
                position
            })),
            { transaction }
        );
        await activity.logEvent(transaction, {
            projectId: req.project.id,
            actorId: req.user.id,
            type: 'BOARD_CREATED',
            payload: { boardId: created.id, name: created.name }
        });

        // MySQL nu garanteaza id-urile la bulkCreate, deci recitim panoul cu coloane
        return Board.findByPk(created.id, { include: [columnInclude], transaction });
    });

    const response = toResponse(board);
    emitProjectEvent(req.project.id, 'BOARD_CREATED', response);
    return res.status(201).json({ ...response, role: req.membership.role });
};

const update = async (req, res) => {
    const { name } = nameSchema.parse(req.body);

    const { board, changed } = await db.transaction(async (transaction) => {
        await lockProject(req.project.id, transaction);
        const current = await Board.findByPk(req.board.id, {
            include: [columnInclude],
            transaction
        });
        if (!current) {
            throw new ApiError(404, 'BOARD_NOT_FOUND', 'Panoul nu exista!');
        }
        if (current.name === name) {
            return { board: current, changed: false };
        }

        await assertUniqueBoardName(req.project.id, name, transaction, current.id);
        const from = current.name;
        await current.update({ name }, { transaction });
        await activity.logEvent(transaction, {
            projectId: req.project.id,
            actorId: req.user.id,
            type: 'BOARD_UPDATED',
            payload: { boardId: current.id, from, to: name }
        });
        return { board: current, changed: true };
    });

    const response = toResponse(board);
    if (changed) {
        emitProjectEvent(req.project.id, 'BOARD_UPDATED', response);
    }
    return res.status(200).json({ ...response, role: req.membership.role });
};

const updateColumns = async (req, res) => {
    const { columns: updates } = updateColumnsSchema.parse(req.body);

    const { board, changed } = await db.transaction(async (transaction) => {
        await lockProject(req.project.id, transaction);
        const current = await Board.findByPk(req.board.id, {
            include: [columnInclude],
            transaction
        });
        if (!current) {
            throw new ApiError(404, 'BOARD_NOT_FOUND', 'Panoul nu exista!');
        }

        const byStatus = new Map(current.columns.map((col) => [col.status, col]));
        const changedCols = [];

        for (const item of updates) {
            const col = byStatus.get(item.status);
            const patch = {};
            if (item.title !== undefined && item.title !== col.title) {
                patch.title = item.title;
            }
            if (item.position !== undefined && item.position !== col.position) {
                patch.position = item.position;
            }
            if (Object.keys(patch).length > 0) {
                await col.update(patch, { transaction });
                changedCols.push({ status: col.status, ...patch });
            }
        }

        if (changedCols.length > 0) {
            await activity.logEvent(transaction, {
                projectId: req.project.id,
                actorId: req.user.id,
                type: 'BOARD_COLUMNS_UPDATED',
                payload: { boardId: current.id, columns: changedCols }
            });
        }
        return { board: current, changed: changedCols.length > 0 };
    });

    const response = toResponse(board);
    if (changed) {
        emitProjectEvent(req.project.id, 'BOARD_COLUMNS_UPDATED', response);
    }
    return res.status(200).json({ ...response, role: req.membership.role });
};

const remove = async (req, res) => {
    await db.transaction(async (transaction) => {
        await lockProject(req.project.id, transaction);
        const current = await Board.findByPk(req.board.id, { transaction });
        if (!current) {
            throw new ApiError(404, 'BOARD_NOT_FOUND', 'Panoul nu exista!');
        }
        await activity.logEvent(transaction, {
            projectId: req.project.id,
            actorId: req.user.id,
            type: 'BOARD_DELETED',
            payload: { boardId: current.id, name: current.name }
        });
        await current.destroy({ transaction });
    });

    emitProjectEvent(req.project.id, 'BOARD_DELETED', { id: req.board.id });
    return res.status(204).end();
};

export default { getAll, getById, create, update, updateColumns, remove };
