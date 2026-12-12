// Everything about dates and time slots for the booking page.

// ---------- dates ----------
export const WEEK_START = 6;   // 0 = Sunday ... 6 = Saturday (weeks in Egypt start on Saturday).

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
];

const pad = (n) => String(n).padStart(2, '0');

// "2026-11-04" built from the LOCAL date (toISOString would shift it to UTC)
export const toISODate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const fromISODate = (iso) => {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d);
};

// "Wed, Nov 4, 2026"
export const formatLongDate = (iso) =>
    fromISODate(iso).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });

export const weekdayLabels = () =>
    Array.from({ length: 7 }, (_, i) => DAY_NAMES[(WEEK_START + i) % 7]);

// Returns 2 visible calendar months starting at monthOffset from today (users can scroll forward to any future month/year).
export function getBookableMonths(today = new Date(), startOffset = 0, count = 2) {
    return Array.from({ length: count }, (_, idx) => {
        const add = startOffset + idx;
        const d = new Date(today.getFullYear(), today.getMonth() + add, 1);
        return { year: d.getFullYear(), month: d.getMonth(), label: `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}` };
    });
}

// Advance booking window: Unlimited future dates for all user roles (only past dates are blocked).
export const maxDaysAhead = () => Infinity;

// First bookable day is today; no upper cap on future dates.
export function getBookingWindow(_days = Infinity, today = new Date()) {
    return { from: toISODate(today), to: '9999-12-31' };
}

// The cells of one month grid: null = empty space before the 1st, otherwise "YYYY-MM-DD".
export function buildMonthCells(year, month) {
    const offset = (new Date(year, month, 1).getDay() - WEEK_START + 7) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    return [
        ...Array(offset).fill(null),
        ...Array.from({ length: daysInMonth }, (_, i) => toISODate(new Date(year, month, i + 1))),
    ];
}

// ---------- live time slots ----------
// Saturday–Thursday: 5:00 PM – 11:00 PM (6 hourly slots)
export const HOURLY_SLOTS = [
    { startTime: '17:00', endTime: '18:00' },
    { startTime: '18:00', endTime: '19:00' },
    { startTime: '19:00', endTime: '20:00' },
    { startTime: '20:00', endTime: '21:00' },
    { startTime: '21:00', endTime: '22:00' },
    { startTime: '22:00', endTime: '23:00' },
];

// Fridays ONLY: 8:00 AM – 11:00 PM (15 hourly slots)
export const FRIDAY_HOURLY_SLOTS = [
    { startTime: '08:00', endTime: '09:00' },
    { startTime: '09:00', endTime: '10:00' },
    { startTime: '10:00', endTime: '11:00' },
    { startTime: '11:00', endTime: '12:00' },
    { startTime: '12:00', endTime: '13:00' },
    { startTime: '13:00', endTime: '14:00' },
    { startTime: '14:00', endTime: '15:00' },
    { startTime: '15:00', endTime: '16:00' },
    { startTime: '16:00', endTime: '17:00' },
    ...HOURLY_SLOTS,
];

export const isFridayISO = (iso) => Boolean(iso) && fromISODate(iso).getDay() === 5;
export const getSlotsForDate = (iso) => (isFridayISO(iso) ? FRIDAY_HOURLY_SLOTS : HOURLY_SLOTS);

export const slotLabel = (slot) => `${slot.start ?? slot.startTime} – ${slot.end ?? slot.endTime}`;

// Maps live backend schedules into UI slot objects with 'available' | 'booked' | 'passed' status
export function getSlotStatuses(iso, liveSchedules = []) {
    const list = Array.isArray(liveSchedules)
        ? liveSchedules
        : (liveSchedules?.schedules || liveSchedules?.data || []);

    const expectedSlots = getSlotsForDate(iso);
    const validStartSet = new Set(expectedSlots.map((s) => s.startTime));
    const endByStart = Object.fromEntries(expectedSlots.map((s) => [s.startTime, s.endTime]));

    const now = new Date();
    const todayISO = toISODate(now);

    return list
        .filter((s) => {
            const raw = String(s.startTime ?? s.start ?? '').trim();
            const padded = /^\d:\d{2}$/.test(raw) ? `0${raw}` : raw;
            return validStartSet.has(padded);
        })
        .map((s) => {
            const raw = String(s.startTime ?? s.start).trim();
            const start = /^\d:\d{2}$/.test(raw) ? `0${raw}` : raw;
            const end = endByStart[start] || String(s.endTime ?? s.end).trim();
            const slotStartTime = new Date(`${iso}T${start}:00`);
            const isElapsedToday = iso === todayISO && !isNaN(slotStartTime.getTime()) && slotStartTime < now;
            const isPastDay = iso < todayISO;
            const available = Boolean(s.isAvailable) && !isElapsedToday && !isPastDay;

            const slot = {
                id: s.id,
                scheduleId: s.id,
                facilityId: s.facilityId,
                date: s.date ? String(s.date).slice(0, 10) : iso,
                startTime: start,
                endTime: end,
                start,
                end,
                durationHrs: 1.0,
                isAvailable: available,
                blockReason: s.blockReason ?? (isElapsedToday || isPastDay ? 'Passed' : null),
            };
            return {
                slot,
                status: available ? 'available' : (isElapsedToday || isPastDay ? 'passed' : 'booked'),
            };
        })
        .sort((a, b) => a.slot.start.localeCompare(b.slot.start));
}

// One date: 'past' (strictly before today) | 'full' (known to have 0 available slots) | 'open' (any today/future date)
export function getDateStatus(iso, cachedSchedulesForDate = null, now = new Date()) {
    const todayISO = toISODate(now);
    if (iso < todayISO) return 'past';

    const list = Array.isArray(cachedSchedulesForDate)
        ? cachedSchedulesForDate
        : (cachedSchedulesForDate?.schedules || cachedSchedulesForDate?.data || null);
    if (Array.isArray(list) && list.length > 0) {
        const statuses = getSlotStatuses(iso, list);
        if (statuses.length > 0) {
            const hasFreeSlot = statuses.some((s) => Boolean(s.slot.isAvailable));
            return hasFreeSlot ? 'open' : 'full';
        }
    }
    return 'open';
}