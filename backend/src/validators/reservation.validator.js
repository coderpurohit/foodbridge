import { z } from 'zod';

export const createReservationSchema = z.object({
  donationId: z.string().refine((id) => /^[0-9a-fA-F]{24}$/.test(id), 'Invalid donation ID'),
  requestedQuantity: z.coerce.number().positive().optional().nullable(),
  notes: z.string().trim().max(500).optional(),
});

export const respondReservationSchema = z.object({
  response: z.enum(['accepted', 'rejected']),
  notes: z.string().trim().max(500).optional(),
});

export const completeReservationSchema = z.object({
  notes: z.string().trim().max(500).optional(),
});

export default { createReservationSchema, respondReservationSchema, completeReservationSchema };
