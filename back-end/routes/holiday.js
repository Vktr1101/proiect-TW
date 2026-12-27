import express from 'express';
import controllers from '../controllers/index.js';
import { requireAuth } from '../config/auth.js';

// Rutele din /api/holidays
const router = express.Router();

router.use(requireAuth);
router.get('/:year', controllers.holiday.getByYear);

export default router;
