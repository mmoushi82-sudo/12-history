const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || '';
export const DEV_AUTH_ENABLED = import.meta.env.VITE_ALLOW_DEV_AUTH === 'true';

const TOKEN_STORAGE_KEY = 'history_access_token';
const DEV_USER_STORAGE_KEY = 'history_dev_auth_user';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export interface DevAuthUser {
  id: string;
  email: string;
  name: string;
  role: 'student' | 'admin';
}

export function getStoredDevUser(): DevAuthUser | null {
  if (!DEV_AUTH_ENABLED) return null;
  try {
    const raw = localStorage.getItem(DEV_USER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as DevAuthUser) : null;
  } catch {
    return null;
  }
}

export function setStoredDevUser(user: DevAuthUser | null) {
  if (!DEV_AUTH_ENABLED) return;
  if (user) {
    localStorage.setItem(DEV_USER_STORAGE_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(DEV_USER_STORAGE_KEY);
  }
}

function getAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  const token = getStoredToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
    return headers;
  }

  const devUser = getStoredDevUser();
  if (DEV_AUTH_ENABLED && devUser) {
    headers['X-Dev-User-Id'] = devUser.id;
    headers['X-Dev-User-Email'] = devUser.email;
    headers['X-Dev-User-Name'] = devUser.name;
    headers['X-Dev-User-Role'] = devUser.role;
  }

  return headers;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const GET_CACHE_TTL_MS = 20_000;
const getCache = new Map<string, { expiresAt: number; data: unknown }>();
const inFlightGets = new Map<string, Promise<unknown>>();

export function clearApiGetCache() {
  getCache.clear();
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const isCacheableGet =
    method === 'GET' &&
    !path.startsWith('/api/exams/') &&
    !path.startsWith('/api/learning/resume') &&
    !path.startsWith('/api/learning/sessions/');

  if (isCacheableGet) {
    const cached = getCache.get(path);
    if (cached && Date.now() < cached.expiresAt) {
      return cached.data as T;
    }
    const existing = inFlightGets.get(path);
    if (existing) {
      return (await existing) as T;
    }
  } else if (method !== 'GET') {
    getCache.clear();
  }

  const runFetch = async (): Promise<T> => {
    const headers = getAuthHeaders();
    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        ...headers,
        ...(options.headers || {}),
      },
    });

    if (res.status === 401) {
      setStoredToken(null);
      getCache.clear();
      window.dispatchEvent(new CustomEvent('auth:expired'));
    }

    if (!res.ok) {
      let detail = `Request failed (${res.status})`;
      try {
        const data = await res.json();
        detail = data.detail || data.message || detail;
      } catch {
        // ignore json parse error
      }
      throw new ApiError(detail, res.status);
    }

    const data = (await res.json()) as T;
    if (isCacheableGet) {
      getCache.set(path, { expiresAt: Date.now() + GET_CACHE_TTL_MS, data });
    }
    return data;
  };

  if (isCacheableGet) {
    const p = runFetch().finally(() => inFlightGets.delete(path));
    inFlightGets.set(path, p);
    return await p;
  }

  return await runFetch();
}
