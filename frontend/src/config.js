// Base URL of the Express/MongoDB backend. Set VITE_API_URL at build time
// (e.g. https://your-backend.example.com). Falls back to the local dev server
// on 5050 (macOS AirPlay holds 5000).
export const API_BASE = String(import.meta.env.VITE_API_URL || 'http://localhost:5050').replace(/\/+$/, '');

export const API_URL = `${API_BASE}/api/boards`;
