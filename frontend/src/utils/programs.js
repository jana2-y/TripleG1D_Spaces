export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// 'YYYY-MM-DD' -> local Date (avoids timezone shifts)
export const parseDate = (s) => {
    const [y, m, d] = String(s).slice(0, 10).split('-').map(Number);
    return new Date(y, m - 1, d);
};

export const fmtDate = (d) =>
    parseDate(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

export const money = (n) =>
    `${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} EGP`;

export const enrolledOf = (p) => Number(p.enrolledCount ?? 0);

export const initials = (name = '') =>
    name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?';

export const whereOf = (p) =>
    [p.university, p.whereLabel, p.floor && `Floor ${p.floor}`, p.room && `Room ${p.room}`]
        .filter(Boolean).join(' · ');

// completed = the end date has passed
export const isCompleted = (p) => {
    const today = new Date();
    return parseDate(p.endDate) < new Date(today.getFullYear(), today.getMonth(), today.getDate());
};

export const programTotals = (programs) => ({
    enrolled: programs.reduce((s, p) => s + enrolledOf(p), 0),
    capacity: programs.reduce((s, p) => s + Number(p.capacity || 0), 0),
    revenue: programs.reduce((s, p) => s + Number(p.cost || 0) * enrolledOf(p), 0),
});

/* ---------- schedule ---------- */
export const toMinutes = (t) => {
    const [h, m] = String(t).split(':').map(Number);
    return h * 60 + (m || 0);
};

export const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

// Monday of the week that contains d
export const startOfWeek = (d) => addDays(d, -((d.getDay() + 6) % 7));

export const sameDay = (a, b) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

// 7 days (Mon..Sun) with every session that falls on each day
export function buildWeek(programs, weekStart) {
    return DAYS.map((name, i) => {
        const date = addDays(weekStart, i);
        const events = programs
            .map((program, idx) => ({ program, color: idx % 3 }))
            .filter(({ program: p }) =>
                p.days?.includes(name) && date >= parseDate(p.startDate) && date <= parseDate(p.endDate))
            .map(({ program, color }) => ({
                program, color,
                start: toMinutes(program.startTime),
                end: toMinutes(program.endTime),
            }))
            .sort((a, b) => a.start - b.start);

        // flag sessions that overlap another one on the same day
        events.forEach((e) => {
            e.clash = events.some((o) => o !== e && o.start < e.end && e.start < o.end);
        });
        return { date, name, events };
    });
}