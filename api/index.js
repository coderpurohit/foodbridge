// Vercel serverless entry point for the backend API.
// Vercel's file-system routing maps this file to `/api`. The rewrite
// `/api/(.*) -> /api` in vercel.json forwards every nested request (e.g.
// /api/v1/health) here while preserving the original path, so Express can
// route it normally. This is the single API handler for the project.
export { default } from '../backend/src/serverless.js';
