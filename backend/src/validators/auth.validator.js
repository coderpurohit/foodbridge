import { z } from 'zod';

const BLOCKED_EMAIL_DOMAINS = new Set([
  'example.com',
  'exam.com',
  'test.com',
  'fake.com',
  'mailinator.com',
  'tempmail.com',
  'yopmail.com',
]);

const isGenuineEmail = (email) => {
  const domain = email.split('@')[1]?.toLowerCase() || '';
  if (BLOCKED_EMAIL_DOMAINS.has(domain)) return false;
  return /^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(domain);
};

// Accepts 10-digit Indian mobile numbers starting with 6-9, with optional +91 / spaces / dashes
const normalizePhone = (val) => String(val || '').replace(/[\s\-()]/g, '').replace(/^\+91/, '');
const phoneSchema = z
  .string()
  .trim()
  .min(1, 'Mobile number is required')
  .refine((val) => /^[6-9]\d{9}$/.test(normalizePhone(val)), {
    message: 'Enter a valid 10-digit Indian mobile number (starting with 6–9)',
  });

const strongPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Z]/, 'Password must include at least 1 uppercase letter')
  .regex(/[a-z]/, 'Password must include at least 1 lowercase letter')
  .regex(/[0-9]/, 'Password must include at least 1 number')
  .regex(/[^A-Za-z0-9]/, 'Password must include at least 1 special character (!@#$%^&*)');

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Full name must be at least 2 characters').max(50),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Please provide a valid email address')
    .refine(isGenuineEmail, {
      message: 'Please use a genuine email address (placeholder domains like example.com are not allowed)',
    }),
  phone: phoneSchema,
  role: z.enum(['donor', 'ngo', 'admin']),
  organizationName: z.string().trim().optional(),
  organizationType: z.string().trim().optional(),
  password: strongPasswordSchema,
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please provide a valid email address'),
  password: z.string().min(6, 'Password is required'),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(50).optional(),
  phone: phoneSchema.optional(),
  organizationName: z.string().trim().optional(),
  organizationType: z.string().trim().optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(6),
  newPassword: strongPasswordSchema,
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please provide a valid email address'),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10, 'Invalid reset token'),
  newPassword: strongPasswordSchema,
});

export const verifyEmailSchema = z.object({
  token: z.string().trim().min(10, 'Invalid verification token'),
});

export const resendVerificationSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please provide a valid email address'),
});

export const ngoVerificationRequestSchema = z.object({
  organizationName: z.string().trim().min(2, 'Organization name is required'),
  registrationNumber: z.string().trim().min(3, 'Registration number is required'),
  city: z.string().trim().min(2, 'City is required'),
  phone: phoneSchema,
});
