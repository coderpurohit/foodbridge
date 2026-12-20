import { Router } from 'express';
import {
  createReservation,
  listReservations,
  respondToReservation,
  confirmPickup,
  completeReservation,
  withdrawReservation,
} from '../controllers/reservation.controller.js';
import { protect, authorize } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { createReservationSchema, respondReservationSchema } from '../validators/reservation.validator.js';

const router = Router();

router.use(protect);
router.get('/', listReservations);
router.post('/', authorize('ngo', 'admin'), validate(createReservationSchema), createReservation);
router.patch('/:id/respond', authorize('donor', 'admin'), validate(respondReservationSchema), respondToReservation);
router.patch('/:id/pickup', confirmPickup);
router.patch('/:id/complete', completeReservation);
router.patch('/:id/withdraw', authorize('ngo', 'admin'), withdrawReservation);

export default router;
