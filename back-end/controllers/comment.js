import { z } from 'zod';
import { db, Comment, User } from '../models/index.js';
import { emitProjectEvent } from '../config/events.js';
import { requiredText } from '../config/validation.js';
import activity from './activity.js';

const createSchema = z.strictObject({
    body: requiredText(2000)
});

const authorInclude = { model: User, as: 'author', attributes: ['id', 'name', 'email'] };

const toResponse = (comment) => ({
    id: comment.id,
    taskId: comment.taskId,
    authorId: comment.authorId,
    author: comment.author
        ? { id: comment.author.id, name: comment.author.name, email: comment.author.email }
        : null,
    body: comment.body,
    createdAt: comment.createdAt,
    updatedAt: comment.updatedAt
});

const getAll = async (req, res) => {
    const comments = await Comment.findAll({
        where: { taskId: req.task.id },
        include: [authorInclude],
        order: [['createdAt', 'ASC'], ['id', 'ASC']]
    });
    return res.status(200).json(comments.map(toResponse));
};

const add = async (req, res) => {
    const { body } = createSchema.parse(req.body);

    const comment = await db.transaction(async (transaction) => {
        const created = await Comment.create({
            taskId: req.task.id,
            authorId: req.user.id,
            body
        }, { transaction });

        await activity.logEvent(transaction, {
            projectId: req.project.id,
            taskId: req.task.id,
            actorId: req.user.id,
            type: 'COMMENT_ADDED',
            payload: { commentId: created.id, preview: body.slice(0, 100) }
        });

        return Comment.findByPk(created.id, { include: [authorInclude], transaction });
    });

    const response = toResponse(comment);
    emitProjectEvent(req.project.id, 'COMMENT_ADDED', response);
    return res.status(201).json(response);
};

export default { getAll, add };
