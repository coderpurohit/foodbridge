import { Router } from 'express';
import { listDonations, getDonationById, createDonation, updateDonation, cancelDonation } from '../controllers/donation.controller.js';
import { protect, optionalProtect, authorize } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { createDonationSchema, updateDonationSchema } from '../validators/donation.validator.js';

const router = Router();

router.get('/', optionalProtect, listDonations);
router.get('/:id', optionalProtect, getDonationById);
router.post('/', protect, authorize('donor', 'admin'), validate(createDonationSchema), createDonation);
router.patch('/:id', protect, authorize('donor', 'admin'), validate(updateDonationSchema), updateDonation);
router.delete('/:id', protect, authorize('donor', 'admin'), cancelDonation);

export default router;
