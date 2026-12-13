import { getToken } from './client';
import { isoDate } from '../utils/reportData';

// GET {API}/admin/reports?campus=GIU&from=2026-09-01&to=2026-11-30
// The response shape is described in `normalizeReport` below.
const API_BASE = (import.meta.env?.VITE_API_URL ?? '').replace(/\/$/, '');
export const REPORT_ENDPOINT = `${API_BASE}/api/admin/reports`;

export async function fetchReport({ campus, from, to }) {
    const query = new URLSearchParams({ campus, from: isoDate(from), to: isoDate(to) });
    const token = getToken?.();
    const res = await fetch(`${REPORT_ENDPOINT}?${query}`, {
        headers: { Accept: 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    });
    if (!res.ok) {
        let message = `Could not load the report (${res.status}).`;
        try { message = (await res.json())?.message || message; } catch { /* keep default */ }
        throw new Error(message);
    }
    return res.json();
}