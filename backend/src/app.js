import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import mongoSanitize from 'express-mongo-sanitize';
import path from 'path';

const app = express();

// API responses are dynamic and per-user, so a browser must never reuse a
// stale copy. Express enables ETag by default, which made browsers revalidate
// GET requests with If-None-Match and receive "304 Not Modified" — serving the
// previously cached JSON (e.g. old OpenStreetMap results) instead of fresh data.
app.set('etag', false);
app.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

// Basic security middleware
app.use(helmet());
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim());
app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
      return cb(new Error('Not allowed by CORS'));
    },
  })
);

// Rate limiting for sensitive endpoints
const limiter = rateLimit({
  max: 100,
  windowMs: 15 * 60 * 1000, // 15 minutes
  message: { error: 'Too many requests from this IP, please try again later.' }
});
app.use('/api/', limiter);

// Body parsing
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true }));

// Data sanitization
app.use(mongoSanitize());

// Routes
import authRoutes from './routes/auth.routes.js';
import userRoutes from './routes/user.routes.js';
import organizationRoutes from './routes/organization.routes.js';
import donationRoutes from './routes/donation.routes.js';
import reservationRoutes from './routes/reservation.routes.js';
import reportRoutes from './routes/report.routes.js';

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/organizations', organizationRoutes);
app.use('/api/v1/donations', donationRoutes);
app.use('/api/v1/reservations', reservationRoutes);
app.use('/api/v1/reports', reportRoutes);

// Health check endpoint
app.get('/api/v1/health', (req, res) => {
  res.json({ status: 'ok', message: 'FoodBridge API is running' });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// Centralized error handling middleware
app.use((err, req, res, next) => {
  console.error('ERROR:', err.message, err.stack);
  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal Server Error';
  const payload = { error: message };
  if (err.code) payload.code = err.code;
  res.status(statusCode).json(payload);
});

export default app;
