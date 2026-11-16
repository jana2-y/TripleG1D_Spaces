
import { api, getStoredUser, saveSession } from './client';
import { toUser } from './adapters';

// Profile overrides (local fallback)
const KEY = 'tripleg1d_profile_overrides';

const read = () => {
    try {
        return JSON.parse(localStorage.getItem(KEY)) ?? {};
    } catch {
        return {};
    }
};

// Get locally saved profile overrides
export const getOverrides = (userKey) => read()[userKey] ?? {};

// Get the currently logged-in user
export async function getCurrentUser() {
    const stored = window.TripleG1D_API?.getCurrentUser
        ? window.TripleG1D_API.getCurrentUser()
        : getStoredUser();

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

// Update profile information
export async function updateProfile(profileData) {
    const res = await window.TripleG1D_API.updateProfile(profileData);

    const stored = getStoredUser() || {};
    const merged = { ...stored, ...(res?.user || {}) };

    saveSession(null, merged);

    return toUser(merged);
}

// Update settings
export async function updateSettings(settingsData) {
    return updateProfile(settingsData);
}

// Update contact information
export async function updateContact(userKey, field, value) {
    const apiBridge = window.TripleG1D_API;

    if (typeof apiBridge?.updateProfile === 'function') {
        await apiBridge.updateProfile({ [field]: value });
    }

    const all = read();

    all[userKey] = {
        ...(all[userKey] ?? {}),
        [field]: value,
    };

    localStorage.setItem(KEY, JSON.stringify(all));
}

// Change password
export async function changePassword(newPassword) {
    const apiBridge = window.TripleG1D_API;

    if (typeof apiBridge?.changePassword === 'function') {
        return apiBridge.changePassword(newPassword);
    }

    throw new Error('Password change is not connected to the backend yet.');
}
