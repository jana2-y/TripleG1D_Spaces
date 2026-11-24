import { useCallback, useMemo, useState } from 'react';
import { useAsync } from './useAsync';
import { getBookings } from '../api/bookings';
import { realBookings } from '../utils/accountState';

const READ_KEY = 'tripleg1d_read_notifications';
const keyFor = (userId) => `${READ_KEY}:${userId ?? 'anon'}`;

const loadRead = (userId) => {
    try {
        return new Set(JSON.parse(localStorage.getItem(keyFor(userId))) ?? []);
    } catch {
        return new Set();
    }
};

const saveRead = (userId, set) => {
    try {
        localStorage.setItem(keyFor(userId), JSON.stringify([...set]));
    } catch {
        /* storage full or blocked: the read state just won't persist */
    }
};

// There is no notifications table in the backend yet, so they are worked out from
// the user's bookings and account status. IDs are stable so "read" survives a reload.
export function buildNotifications(bookings, user, now = Date.now()) {
    const items = [];
    const HOUR = 3_600_000;

    realBookings(bookings).forEach((b) => {
        const starts = new Date(b.startsAt).getTime();
        const ends = new Date(b.endsAt).getTime();

        if (b.rawStatus === 'CONFIRMED' && ends > now && starts - now < 24 * HOUR) {
            const time = new Date(b.startsAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
            items.push({
                id: `soon-${b.id}`, kind: 'info', time: starts,
                title: starts <= now ? 'Your session is on now' : 'Your session starts soon',
                text: `${b.title} at ${time}. Show your QR pass at the gate.`,
            });
        }
        if (b.rawStatus === 'CANCELLED') {
            items.push({ id: `cancelled-${b.id}`, kind: 'warn', time: starts, title: 'Booking cancelled', text: `${b.title} was cancelled.` });
        }
        if (b.rawStatus === 'EXPIRED') {
            items.push({ id: `expired-${b.id}`, kind: 'warn', time: starts, title: 'Slot hold expired', text: `The 5-minute hold on ${b.title} ran out before payment.` });
        }
        if (b.rawStatus === 'NO_SHOW') {
            items.push({ id: `noshow-${b.id}`, kind: 'danger', time: starts, title: 'Missed booking', text: `You did not check in for ${b.title}.` });
        }
    });

    if (user?.bannedUntil && new Date(user.bannedUntil).getTime() > now) {
        const until = new Date(user.bannedUntil).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        items.push({ id: `ban-${user.bannedUntil}`, kind: 'danger', time: now, title: 'Booking paused', text: `New bookings are paused until ${until} because of a late cancellation.` });
    }
    if (Number(user?.penaltyFee) > 0) {
        items.push({ id: `penalty-${user.penaltyFee}`, kind: 'warn', time: now, title: 'Penalty fee on your account', text: `${user.penaltyFee} EGP will be added to your next booking.` });
    }
    if (user?.discountCode) {
        items.push({ id: `discount-${user.discountCode}`, kind: 'info', time: now, title: 'Welcome-back discount', text: `Your code ${user.discountCode} gives 20% off your next off-peak booking.` });
    }

    return items.sort((a, b) => b.time - a.time).slice(0, 20);
}

export function useNotifications(user) {
    const { data: bookings, reload } = useAsync(getBookings, []);
    const userId = user?.id;
    const [readIds, setReadIds] = useState(() => loadRead(userId));

    const items = useMemo(() => buildNotifications(bookings, user), [bookings, user]);
    const unreadCount = items.filter((i) => !readIds.has(i.id)).length;

    const markRead = useCallback((id) => {
        setReadIds((prev) => {
            if (prev.has(id)) return prev;
            const next = new Set(prev).add(id);
            saveRead(userId, next);
            return next;
        });
    }, [userId]);

    const markAllRead = useCallback(() => {
        setReadIds((prev) => {
            const next = new Set(prev);
            items.forEach((i) => next.add(i.id));
            saveRead(userId, next);
            return next;
        });
    }, [items, userId]);

    return { items, readIds, unreadCount, markRead, markAllRead, reload };
}