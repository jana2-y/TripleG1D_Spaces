import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    FolderOpen, CalendarDays, Clock, MapPin, UserCheck, XCircle, CheckCircle2, ChevronRight, ArrowLeft,
} from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import { useAsync } from '../../hooks/useAsync';
import { getCurrentUser } from '../../api/users';
import { getEnrolledPrograms, unenrollFromProgram } from '../../api/programs';
import { getEvents, unregisterFromEvent } from '../../api/events';
import { typeOf, endOf, isExpired, campusOf } from '../../utils/eventHelper';
import { fmtDate, parseDate, whereOf, money, isCompleted } from '../../utils/programs';
import { PROGRAM_CAMPUSES, matchCampus } from '../../utils/programFilters';
import '../../styles/history.css';
import '../../styles/coach.css';
import '../../styles/programs.css';

const KINDS = [
    { key: 'programs', label: 'My Programs' },
    { key: 'events', label: 'My Events' },
    { key: 'tournaments', label: 'My Tournaments' },
];

// the ULM Research Center tab is called "GU in ULM"
const CAMPUS_TABS_WITH_ALL = PROGRAM_CAMPUSES.map((c) =>
    /ulm/i.test(`${c.key} ${c.label}`) ? { ...c, label: 'GU in Ulm' } : c
);

// events and tournaments have no "all campuses" option
const EVENT_CAMPUSES = CAMPUS_TABS_WITH_ALL.filter((c) => ['GIU', 'GUC', 'BERLIN'].includes(c.key));

const STATUS_TABS = [
    { key: 'active', label: 'Active' },
    { key: 'completed', label: 'Completed' },
];

const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

// "18:30" or "6:30 PM" -> { h, m }
const timeOf = (t, fallbackHour) => {
    const m = /(\d{1,2}):(\d{2})\s*([ap]m)?/i.exec(String(t || ''));
    if (!m) return { h: fallbackHour, m: 0 };
    let h = Number(m[1]);
    const ap = m[3]?.toLowerCase();
    if (ap === 'pm' && h < 12) h += 12;
    if (ap === 'am' && h === 12) h = 0;
    return { h, m: Number(m[2]) };
};

// once an event has started, the registration can no longer be cancelled
const eventStarted = (ev) => {
    const d = new Date(ev.date);
    const t = timeOf(ev.startTime, 0);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), t.h, t.m).getTime() <= Date.now();
};

// One status per session, in order: 'completed' | 'upcoming'.
// The session dates come from the program: every chosen weekday between the start and end date.
// A session is completed once its end time has passed.
const sessionStatuses = (p) => {
    const total = Number(p.sessions || 0);
    const weekdays = (p.days || [])
        .map((d) => DAY_KEYS.indexOf(String(d).slice(0, 3).toLowerCase()))
        .filter((i) => i >= 0);
    const end = timeOf(p.endTime, 23);
    const now = Date.now();
    const last = parseDate(p.endDate);
    const day = new Date(parseDate(p.startDate));
    const out = [];

    while (out.length < total && day <= last) {
        if (weekdays.includes(day.getDay())) {
            const endsAt = new Date(day.getFullYear(), day.getMonth(), day.getDate(), end.h, end.m);
            out.push(endsAt.getTime() <= now ? 'completed' : 'upcoming');
        }
        day.setDate(day.getDate() + 1);
    }
    while (out.length < total) out.push('upcoming');
    return out;
};

// Berlin and Ulm are in Germany, so their prices are shown in euros; everything else keeps the usual EGP format
const costLabel = (amount, ...where) =>
    /berlin|ulm/i.test(where.filter(Boolean).join(' ')) ? `EUR ${Number(amount || 0).toFixed(2)}` : money(amount);

const daysLeftOf = (p) => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.max(0, Math.round((parseDate(p.endDate) - today) / 86400000));
};

export default function MyPrograms() {
    const { data: user, loading: userLoading, error: userError, reload: reloadUser } = useAsync(getCurrentUser, null);
    const { data: enrollments, setData: setEnrollments, loading, error, reload } = useAsync(getEnrolledPrograms, []);
    const { data: events, setData: setEvents, loading: evLoading, error: evError, reload: evReload } = useAsync(getEvents, []);

    const [kind, setKind] = useState('programs');
    const [campusFilter, setCampusFilter] = useState('ALL');
    const [statusFilter, setStatusFilter] = useState('active');
    const [selectedId, setSelectedId] = useState(null);
    const [busyId, setBusyId] = useState(null);
    const [notice, setNotice] = useState(null);
    const [actionError, setActionError] = useState(null);

    const chooseKind = (k) => {
        setKind(k);
        setCampusFilter(k === 'programs' ? 'ALL' : 'GIU');   // events & tournaments always have a campus
        setStatusFilter('active');
        setSelectedId(null);
        setNotice(null);
        setActionError(null);
    };

    const isProgramKind = kind === 'programs';
    const campusTabs = isProgramKind ? CAMPUS_TABS_WITH_ALL : EVENT_CAMPUSES;

    // what the user joined, for the chosen kind
    const mine = useMemo(() => {
        if (isProgramKind) return enrollments;
        const type = kind === 'tournaments' ? 'TOURNAMENT' : 'EVENT';
        return events.filter((ev) => ev.isRegistered && typeOf(ev) === type);
    }, [isProgramKind, kind, enrollments, events]);

    const finished = (item) => (isProgramKind ? isCompleted(item) : isExpired(item));
    const inCampus = (item, key) => (isProgramKind ? matchCampus(item, key) : campusOf(item) === key);

    const byStatus = useMemo(
        () => mine.filter((x) => (statusFilter === 'completed') === finished(x)),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [mine, statusFilter, isProgramKind]
    );
    const visible = useMemo(
        () => byStatus.filter((x) => inCampus(x, campusFilter)),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [byStatus, campusFilter, isProgramKind]
    );
    const selected = isProgramKind ? enrollments.find((p) => p.id === selectedId) ?? null : null;

    const handleUnenroll = async (program) => {
        setNotice(null);
        setActionError(null);
        setBusyId(program.id);
        try {
            const res = await unenrollFromProgram(program.id);
            setNotice(res?.message || `Unenrolled from ${program.title}.`);
            setEnrollments((prev) => prev.filter((p) => p.id !== program.id));
            setSelectedId(null);
            reloadUser();
        } catch (err) {
            setActionError(err.message);
        } finally {
            setBusyId(null);
        }
    };

    const handleCancelEntry = async (ev) => {
        setNotice(null);
        setActionError(null);
        setBusyId(ev.id);
        try {
            const res = await unregisterFromEvent(ev.id);
            setNotice(res?.message || `Cancelled registration for ${ev.title}.`);
            setEvents((prev) =>
                prev.map((x) =>
                    x.id === ev.id
                        ? { ...x, isRegistered: false, registeredCount: Math.max(0, (x.registeredCount || 1) - 1) }
                        : x
                )
            );
            reloadUser();
        } catch (err) {
            setActionError(err.message);
        } finally {
            setBusyId(null);
        }
    };

    const failed = userError || error || evError;
    const retry = () => { reloadUser(); reload(); evReload(); };
    const kindLabel = KINDS.find((k) => k.key === kind).label.toLowerCase();

    return (
        <div className="history">
            <Header user={user} />

            <main className="container history__main">
                <div className="history__top">
                    <div>
                        <p className="history__eyebrow">
                            <FolderOpen size={16} strokeWidth={1.8} /> Member Portal • Programs, Events &amp; Tournaments
                        </p>
                        <h1 className="history__title">My Activities</h1>
                    </div>
                </div>

                {userLoading || loading || evLoading || failed ? (
                    <PageStatus loading={userLoading || loading || evLoading} error={failed} onRetry={retry} />
                ) : (
                    <>
                        {/* 1) what do you want to see? */}
                        {!selected && (
                            <div className="tabs" role="tablist" aria-label="Choose what to show">
                                {KINDS.map((k) => {
                                    const on = kind === k.key;
                                    return (
                                        <button
                                            key={k.key}
                                            type="button"
                                            role="tab"
                                            aria-selected={on}
                                            className={`tab ${on ? 'tab--active' : ''}`}
                                            onClick={() => chooseKind(k.key)}
                                        >
                                            {on && <span className="tab__dot" />}
                                            {k.label}
                                        </button>
                                    );
                                })}
                            </div>
                        )}

                        {notice && (
                            <p className="auth__notice" role="status" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <CheckCircle2 size={18} /> {notice}
                            </p>
                        )}
                        {actionError && <p className="auth__error" role="alert">{actionError}</p>}

                        {selected ? (
                            <ProgramOpened
                                p={selected}
                                busy={busyId === selected.id}
                                onBack={() => setSelectedId(null)}
                                onDrop={() => handleUnenroll(selected)}
                            />
                        ) : (
                            <>
                                <div className="pf">
                                    <span className="pf__label">Campus</span>
                                    <div className="tabs" role="tablist" aria-label="Filter by campus">
                                        {campusTabs.map((c) => {
                                            const on = campusFilter === c.key;
                                            return (
                                                <button
                                                    key={c.key}
                                                    type="button"
                                                    role="tab"
                                                    aria-selected={on}
                                                    className={`tab ${on ? 'tab--active' : ''}`}
                                                    onClick={() => setCampusFilter(c.key)}
                                                >
                                                    {on && <span className="tab__dot" />}
                                                    {c.label}
                                                </button>
                                            );
                                        })}
                                    </div>

                                    <span className="pf__label">Status</span>
                                    <div className="tabs" role="tablist" aria-label="Filter by status">
                                        {STATUS_TABS.map((t) => {
                                            const on = statusFilter === t.key;
                                            // counted for the chosen kind and the chosen campus
                                            const count = mine.filter(
                                                (x) => inCampus(x, campusFilter) && (t.key === 'completed') === finished(x)
                                            ).length;
                                            return (
                                                <button
                                                    key={t.key}
                                                    type="button"
                                                    role="tab"
                                                    aria-selected={on}
                                                    className={`tab ${on ? 'tab--active' : ''}`}
                                                    onClick={() => setStatusFilter(t.key)}
                                                >
                                                    {on && <span className="tab__dot" />}
                                                    {t.label}
                                                    <span className="tab__count">{count}</span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                {visible.length === 0 ? (
                                    <div className="history__empty" style={{ display: 'grid', justifyItems: 'center', gap: '0.8rem' }}>
                                        <p>No {statusFilter} {kindLabel.replace('my ', '')} found for this filter.</p>
                                        <Link to={isProgramKind ? '/training' : '/events'} className="btn btn--maroon">
                                            {isProgramKind ? 'Explore Programs' : 'Explore Events & Tournaments'}
                                        </Link>
                                    </div>
                                ) : isProgramKind ? (
                                    <div className="mp-list">
                                        {visible.map((p) => (
                                            <button key={p.id} type="button" className="mp-row" onClick={() => setSelectedId(p.id)}>
                                                <span className="mp-row__img" style={{ backgroundImage: `url(${p.image})` }} />
                                                <span className="mp-row__body">
                                                    <h3>{p.title}</h3>
                                                    <span className="mp-row__meta">
                                                        <span><UserCheck size={14} /> {p.coachName || 'Campus Coach'}</span>
                                                        <span><CalendarDays size={14} /> {fmtDate(p.startDate)} – {fmtDate(p.endDate)}</span>
                                                        <span><Clock size={14} /> {(p.days || []).join(', ')} · {p.startTime} – {p.endTime}</span>
                                                        <span><MapPin size={14} /> {whereOf(p)}</span>
                                                    </span>
                                                </span>
                                                <span className={`mp-status${isCompleted(p) ? ' mp-status--done' : ''}`}>
                                                    {isCompleted(p) ? 'Completed' : 'Active'}
                                                </span>
                                                <ChevronRight size={22} strokeWidth={1.8} />
                                            </button>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="mp-list">
                                        {[...visible].sort((a, b) => endOf(a) - endOf(b)).map((ev) => {
                                            const done = isExpired(ev);
                                            return (
                                                <div key={ev.id} className="mp-row" style={{ cursor: 'default' }}>
                                                    <span className="mp-row__img" style={{ backgroundImage: `url(${ev.image})` }} />
                                                    <span className="mp-row__body">
                                                        <h3>{ev.title}</h3>
                                                        <span className="mp-row__meta">
                                                            <span><CalendarDays size={14} /> {fmtDate(ev.date)}</span>
                                                            <span><Clock size={14} /> {ev.startTime} – {ev.endTime}</span>
                                                            <span><MapPin size={14} /> {ev.campus} · {ev.venue}</span>
                                                            <span>{Number(ev.entryFee) > 0 ? costLabel(ev.entryFee, campusOf(ev), ev.campus) : 'Free Entry'}</span>
                                                        </span>
                                                    </span>
                                                    <span className={`mp-status${done ? ' mp-status--done' : ''}`}>
                                                        {done ? 'Completed' : 'Active'}
                                                    </span>
                                                    {!done && !eventStarted(ev) && (
                                                        <button
                                                            type="button"
                                                            className="btn btn--danger"
                                                            disabled={busyId === ev.id}
                                                            onClick={() => handleCancelEntry(ev)}
                                                        >
                                                            <XCircle size={15} /> {busyId === ev.id ? 'Cancelling…' : 'Cancel Entry'}
                                                        </button>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </>
                        )}
                    </>
                )}
            </main>

            <Footer />
        </div>
    );
}

// the opened program: details, days left, session circles and the weekly schedule
function ProgramOpened({ p, busy, onBack, onDrop }) {
    const completed = isCompleted(p);
    const statuses = sessionStatuses(p).map((st) => (completed ? 'completed' : st));
    const left = daysLeftOf(p);

    // a program can only be dropped before its start date
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const notStarted = parseDate(p.startDate) > today;

    return (
        <div className="mp-detail">
            <button type="button" className="bk-crumb" onClick={onBack}>
                <ArrowLeft size={16} strokeWidth={2} /> Back to my activities
            </button>

            <section className="mp-card">
                <div className="mp-top">
                    <div>
                        <h2 style={{ fontSize: '1.6rem', marginBottom: '.4rem' }}>{p.title}</h2>
                        {p.description && <p style={{ color: 'var(--muted)', fontSize: '.9rem' }}>{p.description}</p>}
                    </div>
                    <span className="mp-left">
                        {completed ? 'Program completed' : `${left} ${left === 1 ? 'day' : 'days'} left`}
                    </span>
                </div>

                <ul className="program-card__meta" style={{ marginTop: '.9rem' }}>
                    <li><UserCheck size={15} /> {p.coachName || 'Campus Coach'}</li>
                    <li><CalendarDays size={15} /> {fmtDate(p.startDate)} – {fmtDate(p.endDate)}</li>
                    <li><Clock size={15} /> {(p.days || []).join(', ')} · {p.startTime} – {p.endTime}</li>
                    <li><MapPin size={15} /> {whereOf(p)}</li>
                </ul>
            </section>

            <section className="mp-card">
                <h2>Sessions ({statuses.length})</h2>
                <div className="dots" aria-label="Sessions">
                    {statuses.map((st, i) => (
                        <span
                            key={i}
                            className="dot"
                            style={st === 'completed' ? { background: 'var(--red)', borderColor: 'var(--red)', color: '#fff' } : undefined}
                            title={`Session ${i + 1}: ${st}`}
                        >
                            {i + 1}
                        </span>
                    ))}
                </div>
                <div className="dots-legend">
                    <span><i style={{ background: 'var(--red)', borderColor: 'var(--red)' }} />Completed</span>
                    <span><i />Upcoming</span>
                </div>
            </section>

            {!completed && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                    <p className="program-card__price">{costLabel(p.cost, p.campus, p.university, whereOf(p))}</p>
                    {notStarted && (
                        <button type="button" className="btn btn--danger" disabled={busy} onClick={onDrop}>
                            <XCircle size={15} /> {busy ? 'Leaving…' : 'Drop Program'}
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}