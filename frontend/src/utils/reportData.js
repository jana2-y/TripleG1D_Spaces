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

    // a single month is split into 4 weekly buckets (Days 1-7, 8-14, 15-21, 22-end);
    // longer periods stay grouped month by month
    const weeks = [];
    if (n === 1) {
        const lastDay = end.getDate();
        const tail = `${MONTHS[start.getMonth()].slice(0, 3)} ${start.getFullYear()}`;
        [
            [1, 7],
            [8, 14],
            [15, 21],
            [22, lastDay],
        ].forEach(([dFrom, dTo], idx) => {
            const wNum = idx + 1;
            weeks.push({
                key: `week-${wNum}`,
                week: wNum,
                label: `Week ${wNum}`,
                tip: `Week ${wNum} (${dFrom}–${dTo} ${tail})`,
            });
        });
    }

    const title = n === 1
        ? `${MONTHS[start.getMonth()]} ${start.getFullYear()}`
        : `${MONTHS[start.getMonth()]} ${start.getFullYear()} – ${MONTHS[end.getMonth()]} ${end.getFullYear()}`;

    return {
        from: start,
        to: end,
        months,
        weeks,
        granularity: n === 1 ? 'week' : 'month',
        title,
        text: `${longDate(start)} – ${longDate(end)}`,
    };
}

/* ------------------------------------------------------------------ */
/* data from the backend                                              */
/* ------------------------------------------------------------------ */

const num = (v) => Number(v) || 0;

// every value the page reads has a safe default, so an empty period never crashes the page
export function normalizeReport(raw, range) {
    const r = raw ?? {};
    const b = r.bookings ?? {};
    const rev = r.revenue ?? {};
    const u = r.users ?? {};
    const a = r.activities ?? {};

    const weekly = range.granularity === 'week' || r.granularity === 'week';

    // one entry for every week (Week 1–Week 4 for 1 month) or every month (longer periods), missing ones are 0
    const series = (monthList, weekList, field) => {
        if (weekly) {
            const source = Array.isArray(weekList) && weekList.length > 0
                ? weekList
                : (Array.isArray(monthList) ? monthList : []);
            return (range.weeks ?? []).map((w) => {
                const match = source.find(
                    (x) =>
                        Number(x?.week) === w.week ||
                        String(x?.key || '') === w.key ||
                        String(x?.label || x?.month || '').toLowerCase() === w.label.toLowerCase()
                );
                return {
                    key: w.key,
                    label: w.label,
                    tip: match?.tip ?? w.tip,
                    value: num(match?.[field]),
                };
            });
        }
        return range.months.map((m) => ({
            key: m.key,
            label: m.label,
            tip: m.label,
            value: num((monthList ?? []).find((x) => x.month === m.key)?.[field]),
        }));
    };

    const gross = series(rev.byMonth, rev.byWeek, 'gross');
    const grossTotal = gross.reduce((sum, x) => sum + x.value, 0);

    return {
        currency: r.currency || rev.currency || 'EGP',
        unit: weekly ? 'week' : 'month',
        dailyMissing: false,
        bookings: {
            total: num(b.total),
            byMonth: series(b.byMonth, b.byWeek, 'count'),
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
            registrationsByMonth: series(u.registrationsByMonth, u.registrationsByWeek, 'count'),
        },
        activities: {
            byMonth: series(a.byMonth, a.byWeek, 'total'),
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

const money = (v, currency = 'EGP') => `${currency} ${num(v).toFixed(2)}`;
const hourLabel = (h) => `${pad(h)}:00–${pad(h + 1)}:00`;

// each section becomes a titled table: [{ title, rows: [[...], ...] }]
export function sectionTables(key, data) {
    const currency = data.currency || 'EGP';
    const per = data.unit === 'week' ? 'week' : 'month';
    const Per = per[0].toUpperCase() + per.slice(1);
    if (key === 'bookings') {
        const b = data.bookings;
        return [
            { title: 'Booking summary', rows: [['Total bookings', b.total], ['Completed', b.status.completed], ['Active', b.status.active], ['Cancelled', b.status.cancelled]] },
            { title: `Bookings per ${per}`, rows: [[Per, 'Bookings'], ...b.byMonth.map((m) => [m.tip ?? m.label, m.value])] },
            { title: 'Most booked facilities', rows: [['Facility', 'Number of reservations'], ...b.topFacilities.map((f) => [f.name, f.reservations])] },
            { title: 'Peak booking hours', rows: [['Hour', 'Bookings'], ...b.peakHours.map((h) => [hourLabel(h.hour), h.count])] },
        ];
    }
    if (key === 'revenue') {
        const r = data.revenue;
        return [
            { title: 'Financial breakdown', rows: [['Gross revenue', money(r.gross, currency)], ['Maintenance (20%)', money(r.maintenance, currency)], ['Net university revenue (80%)', money(r.net, currency)]] },
            { title: `Revenue per ${per}`, rows: [[Per, 'Gross revenue', 'Maintenance (20%)', 'Net revenue'], ...r.byMonth.map((m) => [m.tip ?? m.label, money(m.value, currency), money(m.value * 0.2, currency), money(m.value * 0.8, currency)])] },
        ];
    }
    if (key === 'users') {
        const u = data.users;
        return [
            { title: 'Registered users by role', rows: [['Students', u.byRole.students], ['Staff', u.byRole.staff], ['External users', u.byRole.external], ['Coaches', u.byRole.coaches]] },
            { title: 'Users in this period', rows: [['New registrations', u.registrations], ['Active users', u.active], ['Banned users', u.banned], ['Cancelled bookings', u.cancelledBookings]] },
            { title: `New registrations per ${per}`, rows: [[Per, 'Registrations'], ...u.registrationsByMonth.map((m) => [m.tip ?? m.label, m.value])] },
        ];
    }
    const a = data.activities;
    return [
        { title: `Activities per ${per}`, rows: [[Per, 'Activity registrations & redemptions'], ...(a.byMonth ?? []).map((m) => [m.tip ?? m.label, m.value])] },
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