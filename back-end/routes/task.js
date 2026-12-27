import express from 'express';
import controllers from '../controllers/index.js';
import activity from '../controllers/activity.js';
import { requireAuth } from '../config/auth.js';
import { requireMember, requireManager } from '../controllers/member.js';
import { requireBoardMember } from '../controllers/board.js';
import { requireTaskMember } from '../controllers/task.js';

// Rutele din /api/projects/:projectId/tasks
export const projectTasksRouter = express.Router({ mergeParams: true });
projectTasksRouter.use(requireAuth, requireMember);
projectTasksRouter.get('/all', controllers.task.getAll);

// Rutele din /api/boards/:boardId/tasks
export const boardTasksRouter = express.Router({ mergeParams: true });
boardTasksRouter.use(requireAuth, requireBoardMember);
boardTasksRouter.post('/create', controllers.task.create);

// Rutele din /api/tasks
const taskRouter = express.Router();
taskRouter.use(requireAuth);
taskRouter.get('/:taskId/details', requireTaskMember, controllers.task.getById);
taskRouter.patch('/:taskId/update', requireTaskMember, controllers.task.update);
taskRouter.post('/:taskId/change-status', requireTaskMember, controllers.task.changeStatus);
taskRouter.get('/:taskId/history', requireTaskMember, activity.getTaskHistory);
taskRouter.get('/:taskId/comments/all', requireTaskMember, controllers.comment.getAll);
taskRouter.post('/:taskId/comments/add', requireTaskMember, controllers.comment.add);
taskRouter.delete('/:taskId/delete', requireTaskMember, requireManager, controllers.task.remove);

export default taskRouter;
