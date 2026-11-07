// Everything about dates and time slots for the booking page.

// ---------- dates ----------
export const WEEK_START = 6;   // 0 = Sunday ... 6 = Saturday (weeks in Egypt start on Saturday). Change if you like.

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

// First and last bookable day: today ... last day of next month.
export const maxDaysAhead = (role) => (role === 'EXTERNAL_GUEST' ? 2 : 7);

// First and last bookable day: today ... today + days.
export function getBookingWindow(days = 7, today = new Date()) {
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

// ---------- time slots ----------
const FIRST_START = 9 * 60;   // first slot starts at 09:00
const SLOT_LENGTH = 90;       // minutes
const SLOT_COUNT = 8;         // last slot is 19:30 - 21:00

const toHHMM = (minutes) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;

export const SLOTS = Array.from({ length: SLOT_COUNT }, (_, i) => ({
    start: toHHMM(FIRST_START + i * SLOT_LENGTH),
    end: toHHMM(FIRST_START + (i + 1) * SLOT_LENGTH),
}));

export const slotLabel = (slot) => `${slot.start} – ${slot.end}`;

// Every slot of one date with its state: 'available' | 'booked' | 'passed'
export function getSlotStatuses(iso, bookedStarts = [], now = new Date()) {
    const isToday = iso === toISODate(now);
    const nowHHMM = toHHMM(now.getHours() * 60 + now.getMinutes());

    return SLOTS.map((slot) => {
        if (bookedStarts.includes(slot.start)) return { slot, status: 'booked' };
        if (isToday && slot.start <= nowHHMM) return { slot, status: 'passed' };
        return { slot, status: 'available' };
    });
}

// One date: 'past' (before today) | 'full' (nothing left to book) | 'open'
export function getDateStatus(iso, bookedStarts = [], now = new Date(), lastISO = null) {
    if (iso < toISODate(now) || (lastISO && iso > lastISO)) return 'past';
    const hasFreeSlot = getSlotStatuses(iso, bookedStarts, now).some((s) => s.status === 'available');
    return hasFreeSlot ? 'open' : 'full';
}