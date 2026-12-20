import { z } from 'zod';

export const createReportSchema = z.object({
  reportedType: z.enum(['donation', 'user']),
  reportedId: z.string().refine((id) => /^[0-9a-fA-F]{24}$/.test(id), 'Invalid target ID'),
  reason: z.enum(['expired', 'contaminated', 'incorrect-info', 'spam', 'other']),
  description: z.string().trim().max(1000).optional(),
});

export const resolveReportSchema = z.object({
  status: z.enum(['REVIEWED', 'RESOLVED', 'DISMISSED']),
  resolutionNotes: z.string().trim().max(1000).optional(),
});

export default { createReportSchema, resolveReportSchema };
