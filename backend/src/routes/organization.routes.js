import { Router } from 'express';
import {
  listOrganizations,
  getNearbyExternalNgos,
  getOrganizationById,
  verifyOrganization,
} from '../controllers/organization.controller.js';
import { protect, authorize } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { updateVerificationSchema } from '../validators/user.validator.js';

const router = Router();

router.get('/nearby-places', getNearbyExternalNgos);
router.get('/', listOrganizations);
router.get('/:id', getOrganizationById);
router.patch('/:id/verify', protect, authorize('admin'), validate(updateVerificationSchema), verifyOrganization);

export default router;
