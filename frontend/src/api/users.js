import { api, getStoredUser, saveSession } from './client';
import { toUser } from './adapters';

// Returns the logged-in user. Asks the backend for fresh data (wallet balance, penalties,
// discount code) and falls back to the user saved at login if the backend can't be reached
// or does not have GET /auth/me yet. A 401 (expired token) is handled in client.js.
export async function getCurrentUser() {
  const stored = window.TripleG1D_API ? window.TripleG1D_API.getCurrentUser() : getStoredUser();
  if (!stored) {
    throw new Error('Please sign in to view your account.');
  }
  try {
    const res = await api.get('/auth/me');
    const merged = { ...stored, ...res.user };
    saveSession(null, merged);
    return toUser(merged);
  } catch (err) {
    if (err.status === 401) throw err;
    return toUser(stored);
  }
}