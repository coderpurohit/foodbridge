import 'dotenv/config';
import app from './app.js';
import { connectDB, sanitizeMongoError } from './config/db.js';

// Vercel (serverless) entry point. connectDB() validates MONGODB_URI, caches the
// connection across invocations and logs redacted diagnostics on failure.
export default async function handler(req, res) {
  try {
    await connectDB();
  } catch (err) {
    // `diagnostic` is the sanitized reason only (credentials are stripped by
    // sanitizeMongoError). It lets a misconfiguration be identified from the
    // response without needing access to Vercel function logs.
    const diagnostic = sanitizeMongoError(err && err.message);
    res.status(500).json({ error: 'Database connection failed', diagnostic });
    return;
  }
  return app(req, res);
}
