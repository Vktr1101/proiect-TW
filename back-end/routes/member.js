import express from 'express';
import controllers from '../controllers/index.js';
import { requireAuth } from '../config/auth.js';
import { requireMember, requireManager } from '../controllers/member.js';

// Toate rutele incep cu /api/projects/:projectId/members
// mergeParams aduce si :projectId, care este definit in routes/index.js
const router = express.Router({ mergeParams: true });

router.use(requireAuth, requireMember);

router.get('/all', controllers.member.getAll);
router.post('/add', requireManager, controllers.member.add);
router.patch('/:userId/change-role', requireManager, controllers.member.updateRole);
router.delete('/:userId/remove', requireManager, controllers.member.remove);

export default router;
