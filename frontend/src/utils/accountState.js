import { getBookingState } from './bookingState';

// A PENDING_PAYMENT hold is not a real booking yet, so the account pages ignore it.
export const realBookings = (list = []) => list.filter((b) => b.rawStatus !== 'PENDING_PAYMENT');

export function summarize(bookings, now = Date.now()) {
    const s = { total: 0, upcoming: 0, finished: 0, cancelled: 0, hours: 0, spent: 0 };
    realBookings(bookings).forEach((b) => {
        const state = getBookingState(b, now);
        s.total += 1;
        if (state === 'active') s.upcoming += 1;
        if (state === 'cancelled') s.cancelled += 1;
        if (state === 'finished' && b.rawStatus !== 'NO_SHOW') {
            s.finished += 1;
            s.hours += (new Date(b.endsAt) - new Date(b.startsAt)) / 3_600_000;
        }
        if (state !== 'cancelled' && b.price != null) s.spent += b.price;
    });
    return s;
}

// Rewards: 50 points per completed session.
export const POINTS_PER_SESSION = 50;
export const TIERS = [
    { key: 'bronze', name: 'Bronze', min: 0 },
    { key: 'silver', name: 'Silver', min: 250 },
    { key: 'gold', name: 'Gold', min: 750 },
];

export function rewardStatus(finishedSessions, bonusPoints = 0) {
    const points = finishedSessions * POINTS_PER_SESSION + Number(bonusPoints || 0);
    const index = TIERS.reduce((best, t, i) => (points >= t.min ? i : best), 0);
    const current = TIERS[index];
    const next = TIERS[index + 1] ?? null;
    const progress = next ? (points - current.min) / (next.min - current.min) : 1;
    return { points, current, next, progress, toNext: next ? next.min - points : 0 };
}

export const formatDay = (iso) =>
    new Date(iso).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });