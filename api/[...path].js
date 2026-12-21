// Root-level Vercel catch-all serverless entry point.
// Matches every /api/* request via Vercel's file-system routing (no rewrite
// needed), so the backend receives the original request path (e.g.
// /api/v1/health) and Express can route it normally.
export { default } from '../backend/src/serverless.js';
