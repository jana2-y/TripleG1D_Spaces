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

// The two months you can book in: this month and the next one.
export function getBookableMonths(today = new Date()) {
    return [0, 1].map((add) => {
        const d = new Date(today.getFullYear(), today.getMonth() + add, 1);
        return { year: d.getFullYear(), month: d.getMonth(), label: `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}` };
    });
}

// Advance booking window: All user roles can book up to 30 days (1 full month) in advance.
export const maxDaysAhead = () => 30;

// First and last bookable day: today ... today + 30 days (1 full month).
export function getBookingWindow(days = 30, today = new Date()) {
    const last = new Date(today.getFullYear(), today.getMonth(), today.getDate() + days);
    return { from: toISODate(today), to: toISODate(last) };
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
export const slotLabel = (slot) => `${slot.start ?? slot.startTime} – ${slot.end ?? slot.endTime}`;

// Maps live backend schedules into UI slot objects with 'available' | 'booked' status
export function getSlotStatuses(iso, liveSchedules = []) {
    const list = Array.isArray(liveSchedules)
        ? liveSchedules
        : (liveSchedules?.schedules || liveSchedules?.data || []);
    return list.map((s) => {
        const slot = {
            id: s.id,
            scheduleId: s.id,
            facilityId: s.facilityId,
            date: s.date ? String(s.date).slice(0, 10) : iso,
            startTime: s.startTime ?? s.start,
            endTime: s.endTime ?? s.end,
            start: s.startTime ?? s.start,
            end: s.endTime ?? s.end,
            durationHrs: s.durationHrs ?? 1.5,
            isAvailable: Boolean(s.isAvailable),
            blockReason: s.blockReason ?? null,
        };
        return {
            slot,
            status: slot.isAvailable ? 'available' : 'booked',
        };
    });
}

// One date: 'past' (before today or beyond the 30-day 1-month window) | 'full' (known to have 0 available slots) | 'open'
export function getDateStatus(iso, cachedSchedulesForDate = null, now = new Date(), daysAhead = 30) {
    const { from, to } = getBookingWindow(daysAhead, now);
    if (iso < from || iso > to) return 'past';
    const list = Array.isArray(cachedSchedulesForDate)
        ? cachedSchedulesForDate
        : (cachedSchedulesForDate?.schedules || cachedSchedulesForDate?.data || null);
    if (Array.isArray(list) && list.length > 0) {
        const hasFreeSlot = list.some((s) => Boolean(s.isAvailable));
        return hasFreeSlot ? 'open' : 'full';
    }
    return 'open';
}
