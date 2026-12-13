/* ------------------------------------------------------------------ */
/* periods                                                            */
/* ------------------------------------------------------------------ */

export const MONTHS = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
];

export const PERIODS = [
    { value: '1', label: '1 month' },
    { value: '3', label: 'Last 3 months' },
    { value: '6', label: 'Last 6 months' },
    { value: '12', label: 'Last 12 months' },
];

export const FIRST_YEAR = 2021;

// 2021 … next year (next year is allowed, its report is simply empty)
export const yearOptions = (now = new Date()) => {
    const out = [];
    for (let y = FIRST_YEAR; y <= now.getFullYear() + 1; y += 1) out.push(y);
    return out;
};

// month numbers (0-11) that can be chosen for a year: never a month that has not started yet
// in the current year. Past years: all 12. Next year: all 12 (empty report).
export const monthOptions = (year, now = new Date()) => {
    const last = Number(year) === now.getFullYear() ? now.getMonth() : 11;
    return Array.from({ length: last + 1 }, (_, i) => i);
};

const pad = (n) => String(n).padStart(2, '0');
export const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const monthKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const shortMonth = (d) => `${MONTHS[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`;
const longDate = (d) => `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`;

/**
 * "1 month"        -> the month + year that was picked
 * "last N months"  -> the N whole calendar months before the current month
 *                     (in December: last 3 months = September, October, November)
 */
export function periodRange({ period, month, year, now = new Date() }) {
    const n = Number(period);
    let start;
    let end;

    if (n === 1) {
        start = new Date(Number(year), Number(month), 1);
        end = new Date(Number(year), Number(month) + 1, 0);
    } else {
        start = new Date(now.getFullYear(), now.getMonth() - n, 1);
        end = new Date(now.getFullYear(), now.getMonth(), 0);
    }

    const months = [];
    for (let d = new Date(start); d <= end; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
        months.push({ key: monthKey(d), label: shortMonth(d) });
    }

    // a single month is shown day by day, longer periods month by month
    const days = [];
    if (n === 1) {
        for (let d = new Date(start); d <= end; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
            days.push({ key: isoDate(d), label: String(d.getDate()), tip: longDate(d) });
        }
    }

    const title = n === 1
        ? `${MONTHS[start.getMonth()]} ${start.getFullYear()}`
        : `${MONTHS[start.getMonth()]} ${start.getFullYear()} – ${MONTHS[end.getMonth()]} ${end.getFullYear()}`;

    return {
        from: start,
        to: end,
        months,
        days,
        granularity: n === 1 ? 'day' : 'month',
        title,
        text: `${longDate(start)} – ${longDate(end)}`,
    };
}

/* ------------------------------------------------------------------ */
/* data from the backend                                              */
/* ------------------------------------------------------------------ */

const num = (v) => Number(v) || 0;

// every value the page reads has a safe default, so an empty period never crashes the page
const dayOf = (x) => String(x?.day ?? x?.date ?? '').slice(0, 10);

export function normalizeReport(raw, range) {
    const r = raw ?? {};
    const b = r.bookings ?? {};
    const rev = r.revenue ?? {};
    const u = r.users ?? {};
    const a = r.activities ?? {};

    const daily = range.granularity === 'day';
    let dailyMissing = false;

    // one entry for every day (1 month) or every month (longer periods), missing ones are 0
    const series = (monthList, dayList, field) => {
        if (daily && Array.isArray(dayList)) {
            return range.days.map((d) => ({
                key: d.key,
                label: d.label,
                tip: d.tip,
                value: num(dayList.find((x) => dayOf(x) === d.key)?.[field]),
            }));
        }
        if (daily) dailyMissing = true;
        return range.months.map((m) => ({
            key: m.key,
            label: m.label,
            tip: m.label,
            value: num((monthList ?? []).find((x) => x.month === m.key)?.[field]),
        }));
    };

    // bar charts of a single month are grouped in blocks of 5 days: 1-5, 6-10 ... up to the last day
    const group = (list) => {
        if (!daily || dailyMissing || list.length === 0) return list;
        const tail = range.days[0].tip.split(' ').slice(1).join(' ');
        const out = [];
        for (let i = 0; i < list.length; i += 5) {
            const part = list.slice(i, i + 5);
            const from = i + 1;
            const to = i + part.length;
            out.push({
                key: `${part[0].key}`,
                label: from === to ? `${from}` : `${from}-${to}`,
                tip: `${from}-${to} ${tail}`,
                value: part.reduce((sum, x) => sum + x.value, 0),
            });
        }
        return out;
    };

    const gross = series(rev.byMonth, rev.byDay, 'gross');
    const grossTotal = gross.reduce((sum, x) => sum + x.value, 0);

    return {
        unit: daily && !dailyMissing ? 'day' : 'month',
        dailyMissing,
        bookings: {
            total: num(b.total),
            byMonth: group(series(b.byMonth, b.byDay, 'count')),
            status: {
                completed: num(b.status?.completed),
                active: num(b.status?.active),
                cancelled: num(b.status?.cancelled),
            },
            topFacilities: (b.topFacilities ?? []).slice(0, 3).map((f) => ({ name: f.name, reservations: num(f.reservations) })),
            peakHours: (b.peakHours ?? []).map((h) => ({ hour: num(h.hour), count: num(h.count) })),
        },
        revenue: {
            byMonth: gross,
            gross: grossTotal,
            maintenance: grossTotal * 0.2,
            net: grossTotal - grossTotal * 0.2,
        },
        users: {
            byRole: {
                students: num(u.byRole?.students),
                staff: num(u.byRole?.staff),
                external: num(u.byRole?.external),
                coaches: num(u.byRole?.coaches),
            },
            registrations: num(u.registrations),
            active: num(u.active),
            banned: num(u.banned),
            cancelledBookings: num(u.cancelledBookings),
            registrationsByMonth: group(series(u.registrationsByMonth, u.registrationsByDay, 'count')),
        },
        activities: {
            programs: {
                totalRegistrations: num(a.programs?.totalRegistrations),
                activeParticipants: num(a.programs?.activeParticipants),
                completed: num(a.programs?.completed),
            },
            events: {
                totalRegistrations: num(a.events?.totalRegistrations),
                fillRate: num(a.events?.fillRate),
            },
            tournaments: {
                totalRegistrations: num(a.tournaments?.totalRegistrations),
                active: num(a.tournaments?.active),
                fillRate: num(a.tournaments?.fillRate),
            },
            offers: {
                claimed: num(a.offers?.claimed),
                redeemed: num(a.offers?.redeemed),
                pointsSpent: num(a.offers?.pointsSpent),
            },
        },
    };
}

/* ------------------------------------------------------------------ */
/* export (CSV and PDF)                                               */
/* ------------------------------------------------------------------ */

export const SECTIONS = [
    { key: 'bookings', label: 'Bookings' },
    { key: 'revenue', label: 'Revenue' },
    { key: 'users', label: 'Users' },
    { key: 'activities', label: 'Activities' },
];

const money = (v) => `EGP ${num(v).toFixed(2)}`;
const hourLabel = (h) => `${pad(h)}:00–${pad(h + 1)}:00`;

// each section becomes a titled table: [{ title, rows: [[...], ...] }]
export function sectionTables(key, data) {
    const per = data.unit === 'day' ? 'day' : 'month';
    const Per = per[0].toUpperCase() + per.slice(1);
    // bookings and registrations are grouped in blocks of 5 days when one month is chosen
    const bar = data.unit === 'day' ? '5 days' : 'month';
    const Bar = data.unit === 'day' ? 'Days' : 'Month';
    if (key === 'bookings') {
        const b = data.bookings;
        return [
            { title: 'Booking summary', rows: [['Total bookings', b.total], ['Completed', b.status.completed], ['Active', b.status.active], ['Cancelled', b.status.cancelled]] },
            { title: `Bookings per ${bar}`, rows: [[Bar, 'Bookings'], ...b.byMonth.map((m) => [m.tip ?? m.label, m.value])] },
            { title: 'Most booked facilities', rows: [['Facility', 'Number of reservations'], ...b.topFacilities.map((f) => [f.name, f.reservations])] },
            { title: 'Peak booking hours', rows: [['Hour', 'Bookings'], ...b.peakHours.map((h) => [hourLabel(h.hour), h.count])] },
        ];
    }
    if (key === 'revenue') {
        const r = data.revenue;
        return [
            { title: 'Financial breakdown', rows: [['Gross booking revenue', money(r.gross)], ['Maintenance (20%)', money(r.maintenance)], ['Net university revenue (80%)', money(r.net)]] },
            { title: `Revenue per ${per}`, rows: [[Per, 'Gross revenue', 'Maintenance (20%)', 'Net revenue'], ...r.byMonth.map((m) => [m.tip ?? m.label, money(m.value), money(m.value * 0.2), money(m.value * 0.8)])] },
        ];
    }
    if (key === 'users') {
        const u = data.users;
        return [
            { title: 'Registered users by role', rows: [['Students', u.byRole.students], ['Staff', u.byRole.staff], ['External users', u.byRole.external], ['Coaches', u.byRole.coaches]] },
            { title: 'Users in this period', rows: [['New registrations', u.registrations], ['Active users', u.active], ['Banned users', u.banned], ['Cancelled bookings', u.cancelledBookings]] },
            { title: `New registrations per ${bar}`, rows: [[Bar, 'Registrations'], ...u.registrationsByMonth.map((m) => [m.tip ?? m.label, m.value])] },
        ];
    }
    const a = data.activities;
    return [
        { title: 'Programs', rows: [['Total registrations', a.programs.totalRegistrations], ['Active participants', a.programs.activeParticipants], ['Completed programs', a.programs.completed]] },
        { title: 'Events', rows: [['Total registrations', a.events.totalRegistrations], ['Registration fill rate', `${a.events.fillRate}%`]] },
        { title: 'Tournaments', rows: [['Total registrations', a.tournaments.totalRegistrations], ['Active tournaments', a.tournaments.active], ['Registration fill rate', `${a.tournaments.fillRate}%`]] },
        { title: 'Offers & rewards', rows: [['Offers claimed', a.offers.claimed], ['Offers redeemed', a.offers.redeemed], ['Points spent', a.offers.pointsSpent]] },
    ];
}

const csvCell = (v) => {
    const t = String(v ?? '');
    return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

function download(filename, content, type) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
}

const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * meta: { campusName, periodTitle, periodText, contentLabel }
 * keys: the sections to include (one for "selected section", all four for the complete report)
 */
export function generateReport({ format, keys, data, meta }) {
    const stamp = `${meta.campusName.replace(/\s+/g, '-')}_${meta.periodTitle.replace(/[^A-Za-z0-9]+/g, '-')}`;
    const sections = keys.map((k) => ({ label: SECTIONS.find((s) => s.key === k).label, tables: sectionTables(k, data) }));

    if (format === 'csv') {
        const lines = [
            ['TripleG1D report'],
            ['Campus', meta.campusName],
            ['Period', `${meta.periodTitle} (${meta.periodText})`],
            ['Content', meta.contentLabel],
        ];
        sections.forEach((s) => {
            lines.push([], [`== ${s.label} ==`]);
            s.tables.forEach((t) => { lines.push([], [t.title], ...t.rows); });
        });
        // BOM so Excel opens the file as UTF-8
        download(`report_${stamp}.csv`, `﻿${lines.map((l) => l.map(csvCell).join(',')).join('\r\n')}`, 'text/csv;charset=utf-8');
        return;
    }

    // PDF: a clean print view; the browser's "Save as PDF" makes the file
    const body = sections.map((s) => `
        <h2>${esc(s.label)}</h2>
        ${s.tables.map((t) => `
            <h3>${esc(t.title)}</h3>
            <table>${t.rows.map((row, i) => `<tr>${row.map((c) => (i === 0 && row.length > 2 ? `<th>${esc(c)}</th>` : `<td>${esc(c)}</td>`)).join('')}</tr>`).join('')}</table>
        `).join('')}
    `).join('');

    const w = window.open('', '_blank');
    if (!w) throw new Error('Your browser blocked the report window. Allow pop-ups for this site and try again.');
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>report_${esc(stamp)}</title>
        <style>
            body{font-family:Arial,Helvetica,sans-serif;color:#111;margin:32px}
            h1{margin:0 0 4px;font-size:24px} .meta{color:#555;margin:0 0 20px;line-height:1.6}
            h2{margin:28px 0 6px;padding-bottom:4px;border-bottom:2px solid #c99a2e;font-size:18px}
            h3{margin:16px 0 6px;font-size:14px}
            table{border-collapse:collapse;width:100%;margin-bottom:8px} td,th{border:1px solid #ddd;padding:6px 10px;text-align:left;font-size:13px}
            th{background:#f4efe6}
        </style></head><body>
        <h1>TripleG1D report</h1>
        <p class="meta">Campus: <b>${esc(meta.campusName)}</b><br>Period: <b>${esc(meta.periodTitle)}</b> (${esc(meta.periodText)})<br>Content: <b>${esc(meta.contentLabel)}</b></p>
        ${body}
        <script>window.onload=function(){window.print()}<\/script>
        </body></html>`);
    w.document.close();
}