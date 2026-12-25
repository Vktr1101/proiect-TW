import express from 'express';
import controllers from '../controllers/index.js';
import { requireAuth } from '../config/auth.js';
import { requireMember, requireManager } from '../controllers/member.js';

// Toate rutele incep cu /api/projects
const router = express.Router();

router.use(requireAuth);

router.get('/all', controllers.project.getAll);
router.post('/create', controllers.project.create);
router.get('/:projectId/details', requireMember, controllers.project.getById);
router.patch('/:projectId/update', requireMember, requireManager, controllers.project.update);
router.delete('/:projectId/delete', requireMember, requireManager, controllers.project.remove);

export default router;
