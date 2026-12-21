import mongoose from 'mongoose';

// Single, validated MongoDB connection shared by every backend entry point:
//   - serverless.js  (Vercel production)
//   - server.js      (local / long-running server)
//   - seed.js        (database seeding script)
//
// The connection is cached on `globalThis` so that serverless invocations on the
// same instance reuse the existing socket pool instead of opening a new
// connection on every request.
const CACHE_KEY = '__foodbridgeMongo';
const VALID_SCHEME = /^mongodb(\+srv)?:\/\//;

// Redact credentials that may appear in driver error messages so secrets never
// reach the logs.
export function sanitizeMongoError(message) {
  if (typeof message !== 'string') return message;
  return message.replace(/mongodb(\+srv)?:\/\/[^@\s]+@/gi, 'mongodb$1://***:***@');
}

// Read and normalise MONGODB_URI. Whitespace is trimmed and accidental wrapping
// quotes are stripped (a common copy/paste artifact when setting env vars in a
// dashboard). Returns a structured result instead of throwing so callers can
// emit safe diagnostics.
function resolveUri(override) {
  const raw = override != null ? override : process.env.MONGODB_URI;
  if (raw == null) return { raw, uri: null, error: 'MONGODB_URI is not set' };

  const uri = String(raw).trim().replace(/^["']|["']$/g, '');
  if (!uri) return { raw, uri: null, error: 'MONGODB_URI is empty' };
  if (!VALID_SCHEME.test(uri)) {
    return { raw, uri, error: 'MONGODB_URI must start with "mongodb://" or "mongodb+srv://"' };
  }
  return { raw, uri, error: null };
}

export async function connectDB(override) {
  const cache = (globalThis[CACHE_KEY] ||= { conn: null, promise: null });
  if (cache.conn) return cache.conn;

  const { raw, uri, error } = resolveUri(override);
  if (error) {
    // Diagnostics only: never log the value, username or password.
    const scheme = uri ? uri.split('://')[0] || '(none)' : '(none)';
    const length = raw == null ? 0 : String(raw).length;
    console.error(
      `[foodbridge-db] ${error} | present=${raw != null} length=${length} scheme="${scheme}"`
    );
    throw new Error(error);
  }

  if (!cache.promise) {
    const scheme = uri.startsWith('mongodb+srv://') ? 'mongodb+srv' : 'mongodb';
    console.log(`[foodbridge-db] Connecting to MongoDB | length=${uri.length} scheme=${scheme}`);
    cache.promise = mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000,
      maxPoolSize: 10,
    });
  }

  try {
    cache.conn = await cache.promise;
    console.log('[foodbridge-db] MongoDB connection established');
    return cache.conn;
  } catch (err) {
    // Do not cache a failed attempt, otherwise this instance would keep reusing
    // a permanently rejected promise. Clearing it lets the next call retry.
    cache.promise = null;
    console.error('[foodbridge-db] MongoDB connection failed:', sanitizeMongoError(err.message));
    throw err;
  }
}
