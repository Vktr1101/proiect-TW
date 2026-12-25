import express from 'express';
import authRouter from './auth.js';
import memberRouter from './member.js';
import projectRouter from './project.js';

const router = express.Router();

router.use('/auth', authRouter);
router.use('/projects/:projectId/members', memberRouter);
router.use('/projects', projectRouter);

export default router;
