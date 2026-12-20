import { Router } from 'express';
import { listUsers, getUserById, updateVerificationStatus, getDashboardStats } from '../controllers/user.controller.js';
import { protect, authorize } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { updateVerificationSchema } from '../validators/user.validator.js';

const router = Router();

router.use(protect);
router.get('/stats', authorize('admin'), getDashboardStats);
router.get('/', authorize('admin'), listUsers);
router.get('/:id', authorize('admin'), getUserById);
router.patch('/:id/verify', authorize('admin'), validate(updateVerificationSchema), updateVerificationStatus);

export default router;
