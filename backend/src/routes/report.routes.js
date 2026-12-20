import { Router } from 'express';
import { createReport, listReports, resolveReport } from '../controllers/report.controller.js';
import { protect, authorize } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { createReportSchema, resolveReportSchema } from '../validators/report.validator.js';

const router = Router();

router.use(protect);
router.get('/', listReports);
router.post('/', validate(createReportSchema), createReport);
router.patch('/:id/resolve', authorize('admin'), validate(resolveReportSchema), resolveReport);

export default router;
