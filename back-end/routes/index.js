import express from 'express';
import authRouter from './auth.js';
import boardRouter, { projectBoardsRouter } from './board.js';
import eventRouter from './event.js';
import holidayRouter from './holiday.js';
import memberRouter from './member.js';
import projectRouter from './project.js';
import taskRouter, { boardTasksRouter, projectTasksRouter } from './task.js';

const router = express.Router();

router.use('/auth', authRouter);
router.use('/holidays', holidayRouter);
router.use('/projects/:projectId/events', eventRouter);
router.use('/projects/:projectId/boards', projectBoardsRouter);
router.use('/projects/:projectId/members', memberRouter);
router.use('/projects/:projectId/tasks', projectTasksRouter);
router.use('/projects', projectRouter);
router.use('/boards/:boardId/tasks', boardTasksRouter);
router.use('/boards', boardRouter);
router.use('/tasks', taskRouter);

export default router;
