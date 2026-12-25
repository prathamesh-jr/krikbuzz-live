const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(
  /\/+$/,
  ''
);
const WS_BASE = (import.meta.env.VITE_WS_URL || 'ws://localhost:5000/ws').replace(
  /\/+$/,
  ''
);

const TOKEN_KEY = 'krikbuzz_token';
const USER_KEY = 'krikbuzz_user';

export function getStoredAuth() {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const rawUser = localStorage.getItem(USER_KEY);
    if (!token || !rawUser) return { token: null, user: null };
    return { token, user: JSON.parse(rawUser) };
  } catch {
    return { token: null, user: null };
  }
}

export function setStoredAuth(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearStoredAuth() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function buildWsUrl(matchId, since = 0) {
  const params = new URLSearchParams({
    matchId,
    since: String(Math.max(0, Number.isFinite(since) ? since : 0)),
  });
  return `${WS_BASE}?${params.toString()}`;
}

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function apiRequest(path, options = {}) {
  const { token } = getStoredAuth();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new ApiError(res.status, data?.error || `Request failed (${res.status})`);
  }

  return data;
}
