import axios from 'axios';
import { API_BASE } from '../config';

export { describeError, statusOf } from './errors';

export const API_ORIGIN = API_BASE;

const TOKEN_KEY = 'gfg_auth_token';

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Storage can be unavailable (private mode); the session then lasts until reload.
  }
}

export const api = axios.create({ baseURL: `${API_ORIGIN}/api` });

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

/** Uploaded files are stored as "/api/files/<key>" so the API host can change. */
export function resolveAssetUrl(src: string): string {
  return src.startsWith('/api/') ? `${API_ORIGIN}${src}` : src;
}

