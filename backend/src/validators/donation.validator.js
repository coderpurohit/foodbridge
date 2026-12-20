import { z } from 'zod';

export const createDonationSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200),
  description: z.string().trim().max(2000).optional().default(''),
  category: z.enum(['vegetarian', 'non-vegetarian', 'bakery', 'dairy', 'produce', 'cooked-meal', 'other']),
  quantity: z.coerce.number().min(0.01, 'Quantity must be greater than 0'),
  unit: z.enum(['kg', 'g', 'ltr', 'ml', 'plate', 'pack', 'box']).default('kg'),
  foodType: z.enum(['vegetarian', 'non-vegetarian']),
  preparedAt: z.coerce.date(),
  collectBy: z.coerce.date(),
  pickupAddress: z.string().trim().min(5, 'Pickup address must be at least 5 characters'),
  location: z
    .object({
      type: z.literal('Point').default('Point'),
      coordinates: z.tuple([z.number(), z.number()]),
      address: z.string().optional(),
    })
    .optional(),
  storageInfo: z.string().trim().max(500).optional().default(''),
  imageUrl: z.union([z.string().url(), z.literal('')]).optional(),
});

export const updateDonationSchema = createDonationSchema.partial();

export default { createDonationSchema, updateDonationSchema };
