// Profile edits. If your backend exposes TripleG1D_API.updateProfile / changePassword
// they are called; otherwise phone and email are kept as a local override.
const KEY = 'tripleg1d_profile_overrides';

const read = () => {
    try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; }
};

export const getOverrides = (userKey) => read()[userKey] ?? {};

export async function updateContact(userKey, field, value) {
    const api = window.TripleG1D_API;
    if (typeof api?.updateProfile === 'function') await api.updateProfile({ [field]: value });

    const all = read();
    all[userKey] = { ...(all[userKey] ?? {}), [field]: value };
    localStorage.setItem(KEY, JSON.stringify(all));
}

export async function changePassword(newPassword) {
    const api = window.TripleG1D_API;
    if (typeof api?.changePassword === 'function') return api.changePassword(newPassword);
    // no backend connected yet: nothing is stored
}