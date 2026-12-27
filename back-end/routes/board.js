import express from 'express';
import controllers from '../controllers/index.js';
import { requireAuth } from '../config/auth.js';
import { requireMember, requireManager } from '../controllers/member.js';
import { requireBoardMember } from '../controllers/board.js';

// Rutele din /api/projects/:projectId/boards
export const projectBoardsRouter = express.Router({ mergeParams: true });
projectBoardsRouter.use(requireAuth, requireMember);
projectBoardsRouter.get('/all', controllers.board.getAll);
projectBoardsRouter.post('/create', requireManager, controllers.board.create);

// Rutele din /api/boards
const boardRouter = express.Router();
boardRouter.use(requireAuth);
boardRouter.get('/:boardId/details', requireBoardMember, controllers.board.getById);
boardRouter.patch('/:boardId/update', requireBoardMember, requireManager, controllers.board.update);
boardRouter.patch('/:boardId/columns/update', requireBoardMember, requireManager, controllers.board.updateColumns);
boardRouter.delete('/:boardId/delete', requireBoardMember, requireManager, controllers.board.remove);

export default boardRouter;
