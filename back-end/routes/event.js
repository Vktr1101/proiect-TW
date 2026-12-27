import express from 'express';
import { requireAuth } from '../config/auth.js';
import { addClient } from '../config/events.js';
import { requireMember } from '../controllers/member.js';

// GET /api/projects/:projectId/events (flux SSE per proiect)
const router = express.Router({ mergeParams: true });

router.use(requireAuth, requireMember);

router.get('/', (req, res) => {
    addClient(req.project.id, req.user.id, res);
});

export default router;
