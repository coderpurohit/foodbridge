import { ZodError } from 'zod';

export const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const issues = result.error?.issues || result.error?.errors || [];
    const formatted = issues.map((e) => ({
      field: Array.isArray(e.path) ? e.path.join('.') : '',
      message: e.message,
    }));
    return res.status(400).json({
      error: formatted[0]?.message || 'Validation failed',
      details: formatted,
    });
  }
  req.body = result.data;
  next();
};
