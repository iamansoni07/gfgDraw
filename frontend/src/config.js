// Base URL of the Express/MongoDB backend. Set VITE_API_URL in Vercel
// (e.g. https://your-backend.vercel.app). Falls back to local dev server.
const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '');

export const API_URL = `${API_BASE}/api/boards`;
