import 'dotenv/config';
import mongoose from 'mongoose';
import app from './app.js';

// Vercel (serverless) entry point. Keeps a single cached MongoDB connection
// across invocations so we don't open a new connection per request.
let cache = globalThis.__foodbridgeMongo;
if (!cache) cache = globalThis.__foodbridgeMongo = { conn: null, promise: null };

async function connectDB() {
  if (cache.conn) return cache.conn;
  if (!cache.promise) {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error('MONGODB_URI is not configured');
    cache.promise = mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  }
  cache.conn = await cache.promise;
  return cache.conn;
}

export default async function handler(req, res) {
  try {
    await connectDB();
  } catch (err) {
    res.status(500).json({ error: 'Database connection failed' });
    return;
  }
  return app(req, res);
}
