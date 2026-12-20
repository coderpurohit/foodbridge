import { z } from 'zod';

export const updateVerificationSchema = z.object({
  verificationStatus: z.enum(['pending', 'verified', 'rejected']),
});

export default { updateVerificationSchema };
