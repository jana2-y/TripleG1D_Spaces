import { getStoredUser } from '../api/client';

/* Notifications created by what the signed-in person does (booking, payment, wallet top-up, ...).
   They are kept in this browser, one list per user, and the bell reads them through useNotifications.
   Notifications for OTHER people (a coach is told a student enrolled, users are told about a new
   facility, ...) need the backend, because they have to reach another account. */

const KEY = 'tripleg1d_notifications';
const keyFor = (userId) => `${KEY}:${userId ?? 'anon'}`;
export const NOTIFY_EVENT = 'tripleg1d:notify';
const MAX_KEPT = 50;

export function loadNotifications(userId) {
    try {
        const list = JSON.parse(localStorage.getItem(keyFor(userId)));
        return Array.isArray(list) ? list : [];
    } catch {
        return [];
    }
}

/* notify({ kind: 'info' | 'warn' | 'danger', title, text, to })
   kind picks the colour dot, `to` (optional) is the page that opens when the notification is clicked.
   Pass the same dedupeKey twice and the second call is ignored. */
export function notify({ kind = 'info', title, text, to = null, dedupeKey = null, userId } = {}) {
    const id = userId ?? getStoredUser()?.id;
    try {
        const list = loadNotifications(id);
        if (dedupeKey && list.some((n) => n.dedupeKey === dedupeKey)) return;
        const item = {
            id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            kind, title, text, to, dedupeKey,
            time: Date.now(),
        };
        localStorage.setItem(keyFor(id), JSON.stringify([item, ...list].slice(0, MAX_KEPT)));
        window.dispatchEvent(new Event(NOTIFY_EVENT));
    } catch {
        /* storage blocked: the notification is simply skipped */
    }
}