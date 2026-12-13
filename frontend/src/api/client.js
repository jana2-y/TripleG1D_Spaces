// Talks to the TripleG1D backend via window.TripleG1D_API (apiBridge.js)
const BASE_URL = import.meta.env.VITE_API_URL ?? window.TripleG1D_API?.BASE_URL ?? 'http://localhost:5000/api';

const TOKEN_KEY = 'tripleg1d_token';
const USER_KEY = 'tripleg1d_user';

export const getToken = () => localStorage.getItem(TOKEN_KEY);

export function getStoredUser() {
  if (window.TripleG1D_API?.getCurrentUser) {
    return window.TripleG1D_API.getCurrentUser();
  }
  try {
    return JSON.parse(localStorage.getItem(USER_KEY));
  } catch {
    return null;
  }
}

export function saveSession(token, user) {
  if (window.TripleG1D_API?.saveSession) {
    window.TripleG1D_API.saveSession(token, user);
    return;
  }
  if (token) localStorage.setItem(TOKEN_KEY, token);
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  if (window.TripleG1D_API?.logout) {
    window.TripleG1D_API.logout();
    return;
  }
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

async function request(path, { method = 'GET', body } = {}) {
  const token = getToken();
  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401 && token) {
      clearSession();
      window.location.assign('/login');
    }
    const error = new Error(data?.error ?? data?.message ?? `Request failed (${response.status})`);
    error.status = response.status;
    error.data = data;
    throw error;
  }
  return data;
}

export const api = {
  get: (path) => request(path),
  post: (path, body) => request(path, { method: 'POST', body }),
  patch: (path, body) => request(path, { method: 'PATCH', body }),
  delete: (path) => request(path, { method: 'DELETE' }),
};
