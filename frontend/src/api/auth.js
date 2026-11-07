import { api, clearSession, saveSession } from './client';

export function register(payload) {
    return api.post('/auth/register', payload);
}

export async function login(email, password) {
    const result = await api.post('/auth/login', { email, password });
    saveSession(result.token, result.user);
    return result.user;
}

export function logout() {
    clearSession();
}