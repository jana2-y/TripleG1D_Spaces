import { getFacilities } from '../api/facilities';
import { getEvents } from '../api/events';
import { getAllPrograms } from '../api/programs';
import { getOffers, audienceAllows } from '../api/offers';
import { typeOf } from './eventHelper';
import { notify } from './notify';

/* "Something new was added" notifications for OTHER people's actions (the admin adds a facility, an event,
   a tournament or an offer; a coach adds a program).
   There is no notifications table in the backend yet, so each person's browser compares the lists it can
   already read with the ids it has seen before, and notifies about the new ones.
   The very first time (nothing seen yet) the current items are only remembered, so nobody gets a flood. */

const SEEN_KEY = 'tripleg1d_seen_ids';
const SCAN_AT = 'tripleg1d_scan_at';
const SCAN_EVERY = 60_000;           // at most once a minute, unless forced (opening the bell)

const loadSeen = (userId) => {
    try {
        return JSON.parse(localStorage.getItem(`${SEEN_KEY}:${userId}`)) ?? {};
    } catch {
        return {};
    }
};
const saveSeen = (userId, seen) => {
    try {
        localStorage.setItem(`${SEEN_KEY}:${userId}`, JSON.stringify(seen));
    } catch { /* storage blocked */ }
};

const listOf = async (fn) => {
    try {
        const res = await fn();
        return Array.isArray(res) ? res : (res?.data ?? []);
    } catch {
        return null;                    // could not load: skip this source, try again next time
    }
};

// what to watch for each kind of person
const sourcesFor = (role) => {
    const r = String(role).toUpperCase();
    if (r === 'COACH') return [];
    const programs = {
        key: 'programs',
        load: () => listOf(getAllPrograms),
        make: (p) => ({ title: 'New program added', text: `${p.title ?? 'A new program'} was added.`, to: r === 'ADMIN' ? null : '/training' }),
    };
    if (r === 'ADMIN') return [programs];
    return [
        {
            key: 'facilities',
            load: async () => (await listOf(getFacilities))?.filter((f) => f.isOpen !== false) ?? null,
            make: (f) => ({ title: 'New facility added', text: `${f.label ?? f.name ?? 'A new facility'} is now available${f.university ? ` at ${f.university}` : ''}.`, to: '/booking' }),
        },
        {
            key: 'events',
            load: async () => (await listOf(getEvents))?.filter((e) => typeOf(e) !== 'TOURNAMENT') ?? null,
            make: (e) => ({ title: 'New event added', text: `${e.title}${e.campus ? ` · ${e.campus}` : ''}`, to: '/events' }),
        },
        {
            key: 'tournaments',
            load: async () => (await listOf(getEvents))?.filter((e) => typeOf(e) === 'TOURNAMENT') ?? null,
            make: (e) => ({ title: 'New tournament added', text: `${e.title}${e.campus ? ` · ${e.campus}` : ''}`, to: '/events' }),
        },
        programs,
        {
            key: 'offers',
            load: async () => (await listOf(getOffers))?.filter((o) => audienceAllows(o, role)) ?? null,
            make: (o) => ({ title: 'New offer added', text: `${o.title}${o.pointsCost != null ? ` · ${o.pointsCost} points` : ''}`, to: '/rewards' }),
        },
    ];
};

export async function scanForNew(user, { force = false } = {}) {
    const userId = user?.id;
    if (userId == null || !user?.role) return;

    try {
        const last = Number(sessionStorage.getItem(`${SCAN_AT}:${userId}`) || 0);
        if (!force && Date.now() - last < SCAN_EVERY) return;
        sessionStorage.setItem(`${SCAN_AT}:${userId}`, String(Date.now()));
    } catch { /* sessionStorage blocked: just scan */ }

    const seen = loadSeen(userId);
    let changed = false;

    for (const src of sourcesFor(user.role)) {
        const items = await src.load();
        if (!items) continue;

        const ids = items.map((i) => String(i.id));
        if (seen[src.key] === undefined) {
            seen[src.key] = ids;           // first time: remember what already exists
            changed = true;
            continue;
        }

        const known = new Set(seen[src.key]);
        items.filter((i) => !known.has(String(i.id))).forEach((i) => {
            notify({ userId, kind: 'info', dedupeKey: `new-${src.key}-${i.id}`, ...src.make(i) });
        });
        seen[src.key] = [...new Set([...seen[src.key], ...ids])];
        changed = true;
    }

    if (changed) saveSeen(userId, seen);
}