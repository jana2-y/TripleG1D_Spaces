import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAsync } from './useAsync';
import { getBookings } from '../api/bookings';
import { getAllUsers } from '../api/operations';
import { realBookings } from '../utils/accountState';
import { loadNotifications, NOTIFY_EVENT } from '../utils/notify';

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

const noData = async () => [];
const HOUR = 3_600_000;

// Worked out from the user's bookings and account status (there is no notifications table in the backend yet).
// IDs are stable so "read" survives a reload.
export function buildNotifications(bookings, user, now = Date.now()) {
    const items = [];

    realBookings(bookings).forEach((b) => {
        const starts = new Date(b.startsAt).getTime();
        const ends = new Date(b.endsAt).getTime();
        const time = new Date(b.startsAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

        if (b.rawStatus === 'CONFIRMED' && starts > now) {
            // two reminders: one day before and one hour before
            if (starts - now <= 24 * HOUR) {
                items.push({
                    id: `remind24-${b.id}`, kind: 'info', time: starts - 24 * HOUR, to: '/past-bookings',
                    title: 'Booking tomorrow',
                    text: `${b.title} starts in less than 24 hours, at ${time}.`,
                });
            }
            if (starts - now <= HOUR) {
                items.push({
                    id: `remind1-${b.id}`, kind: 'warn', time: starts - HOUR, to: '/past-bookings',
                    title: 'Booking in 1 hour',
                    text: `${b.title} starts in about an hour, at ${time}. Show your QR pass at the gate.`,
                });
            }
        }
        if (b.rawStatus === 'CONFIRMED' && starts <= now && ends > now) {
            items.push({
                id: `soon-${b.id}`, kind: 'info', time: starts, to: '/past-bookings',
                title: 'Your session is on now',
                text: `${b.title} at ${time}. Show your QR pass at the gate.`,
            });
        }
        if (b.rawStatus === 'CANCELLED') {
            items.push({ id: `cancelled-${b.id}`, kind: 'warn', time: starts, to: '/past-bookings', title: 'Booking cancelled', text: `${b.title} was cancelled.` });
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

    return items;
}

// admin: a user whose cancellations reached 5 out of 5
export function buildAdminNotifications(users) {
    return (users ?? [])
        .filter((u) => Number(u.cancellationCount || 0) >= 5)
        .map((u) => ({
            id: `cancel5-${u.id}-${u.bannedUntil ?? ''}`,
            kind: 'danger',
            time: u.bannedUntil ? new Date(u.bannedUntil).getTime() : Date.now(),
            to: '/admin/users',
            title: 'Cancellation limit reached',
            text: `${u.fullName} reached 5 out of 5 cancellations.`,
        }));
}

export function useNotifications(user) {
    const userId = user?.id;
    const isAdmin = String(user?.role).toUpperCase() === 'ADMIN';

    const { data: bookings, reload: reloadBookings } = useAsync(isAdmin ? noData : getBookings, []);
    const { data: users, reload: reloadUsers } = useAsync(isAdmin ? getAllUsers : noData, []);
    const [readIds, setReadIds] = useState(() => loadRead(userId));

    // notifications saved by the pages (booking, payment, ...), refreshed whenever one is added
    const [stored, setStored] = useState(() => loadNotifications(userId));
    useEffect(() => {
        const refresh = () => setStored(loadNotifications(userId));
        refresh();
        window.addEventListener(NOTIFY_EVENT, refresh);
        window.addEventListener('storage', refresh);
        return () => {
            window.removeEventListener(NOTIFY_EVENT, refresh);
            window.removeEventListener('storage', refresh);
        };
    }, [userId]);

    const items = useMemo(
        () => [
            ...stored,
            ...buildNotifications(bookings, user),
            ...(isAdmin ? buildAdminNotifications(users) : []),
        ].sort((a, b) => b.time - a.time).slice(0, 30),
        [stored, bookings, users, user, isAdmin]
    );
    const unreadCount = items.filter((i) => !readIds.has(i.id)).length;

    const reload = useCallback(() => {
        setStored(loadNotifications(userId));
        reloadBookings();
        reloadUsers();
    }, [userId, reloadBookings, reloadUsers]);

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