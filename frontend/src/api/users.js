import { api, getStoredUser, saveSession } from './client';
import { toUser } from './adapters';

// Returns the logged-in user. Asks the backend for fresh data (wallet balance, penalties,
// discount code, enrolledPrograms) and falls back to the user saved at login if needed.
export async function getCurrentUser() {
  const stored = window.TripleG1D_API ? window.TripleG1D_API.getCurrentUser() : getStoredUser();
  if (!stored) {
    throw new Error('Please sign in to view your account.');
  }
  try {
    const res = window.TripleG1D_API?.getMe
      ? await window.TripleG1D_API.getMe()
      : await api.get(`/auth/me?userId=${stored.id}`);
    const merged = { ...stored, ...(res?.user || {}) };
    saveSession(null, merged);
    return toUser(merged);
  } catch (err) {
    if (err.status === 401) throw err;
    return toUser(stored);
  }
}

export async function updateProfile(profileData) {
  const res = await window.TripleG1D_API.updateProfile(profileData);
  const stored = getStoredUser() || {};
  const merged = { ...stored, ...(res?.user || {}) };
  saveSession(null, merged);
  return toUser(merged);
}

export async function updateSettings(settingsData) {
  return await updateProfile(settingsData);
}
