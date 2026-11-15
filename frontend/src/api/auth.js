import { clearSession, saveSession } from './client';

export async function register(payload) {
    const res = await window.TripleG1D_API.register(payload);
    if (res?.token && res?.user) {
        saveSession(res.token, res.user);
    }
    return res;
}

export async function login(email, password) {
    const result = await window.TripleG1D_API.login(email, password);
    saveSession(result.token, result.user);
    return result.user;
}

export function logout() {
    window.TripleG1D_API.logout();
    clearSession();
}
