import { useMemo, useState } from 'react';
import { CalendarCheck, CalendarDays, Clock, MapPin, Users, Trophy, CheckCircle2, XCircle } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import { useAsync } from '../../hooks/useAsync';
import { getCurrentUser } from '../../api/users';
import { getEvents, registerForEvent, unregisterFromEvent } from '../../api/events';
import '../../styles/history.css';
import '../../styles/coach.css';

const CAMPUSES = [
    { key: 'ALL', label: 'All Campuses' },
    { key: 'GIU', label: 'GIU' },
    { key: 'GUC', label: 'GUC' },
    { key: 'BERLIN', label: 'GIU Berlin' },
];

const fmtDate = (d) =>
    new Date(d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });

export default function Events() {
    const { data: user, loading: userLoading, error: userError, reload: reloadUser } = useAsync(getCurrentUser, null);
    const { data: events, setData: setEvents, loading, error, reload } = useAsync(getEvents, []);

    const [campusFilter, setCampusFilter] = useState('ALL');
    const [busyId, setBusyId] = useState(null);
    const [notice, setNotice] = useState(null);
    const [actionError, setActionError] = useState(null);

    const filtered = useMemo(() => {
        if (campusFilter === 'ALL') return events;
        return events.filter((ev) => String(ev.campus).toUpperCase() === campusFilter);
    }, [events, campusFilter]);

    const handleRegister = async (ev) => {
        setNotice(null);
        setActionError(null);
        setBusyId(ev.id);
        try {
            const res = await registerForEvent(ev.id);
            setNotice(res?.message || `Registered for ${ev.title}!`);
            setEvents((prev) =>
                prev.map((x) =>
                    x.id === ev.id
                        ? { ...x, isRegistered: true, registeredCount: (x.registeredCount || 0) + 1 }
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

    const handleUnregister = async (ev) => {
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

    const failed = userError || error;
    const retry = () => { reloadUser(); reload(); };

    return (
        <div className="history">
            <Header user={user} />

            <main className="container history__main">
                <div className="history__top">
                    <div>
                        <p className="history__eyebrow">
                            <CalendarCheck size={16} strokeWidth={1.8} /> Collegiate Championships • Tournaments &amp; Showcases
                        </p>
                        <h1 className="history__title">Campus Events</h1>
                    </div>
                    {!loading && !error && (
                        <span className="total-pill"><i /> {filtered.length} Upcoming Events</span>
                    )}
                </div>

                {userLoading || loading || failed ? (
                    <PageStatus loading={userLoading || loading} error={failed} onRetry={retry} />
                ) : (
                    <>
                        <div className="tabs" role="tablist" aria-label="Filter events by campus">
                            {CAMPUSES.map((c) => {
                                const active = campusFilter === c.key;
                                const count = c.key === 'ALL'
                                    ? events.length
                                    : events.filter((ev) => String(ev.campus).toUpperCase() === c.key).length;
                                return (
                                    <button
                                        key={c.key}
                                        type="button"
                                        role="tab"
                                        aria-selected={active}
                                        className={`tab ${active ? 'tab--active' : ''}`}
                                        onClick={() => setCampusFilter(c.key)}
                                    >
                                        {active && <span className="tab__dot" />}
                                        {c.label}
                                        <span className="tab__count">{count}</span>
                                    </button>
                                );
                            })}
                        </div>

                        {notice && (
                            <p className="auth__notice" role="status" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                                <CheckCircle2 size={18} /> {notice}
                            </p>
                        )}
                        {actionError && <p className="auth__error" role="alert">{actionError}</p>}

                        {filtered.length === 0 ? (
                            <div className="history__empty">No campus events scheduled for this filter right now.</div>
                        ) : (
                            <div className="program-grid">
                                {filtered.map((ev) => {
                                    const full = (ev.registeredCount || 0) >= ev.capacity;
                                    const feeLabel = Number(ev.entryFee) > 0 ? `${Number(ev.entryFee).toFixed(2)} EGP` : 'Free Entry';

                                    return (
                                        <article key={ev.id} className="program-card">
                                            <div className="program-card__img" style={{ backgroundImage: `url(${ev.image})` }}>
                                                <span className="chip"><i className="chip__dot" />{ev.categoryLabel}</span>
                                            </div>
                                            <div className="program-card__body" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                                                <h3>{ev.title}</h3>
                                                {ev.description && (
                                                    <p style={{ fontSize: '0.83rem', color: 'var(--muted)', lineHeight: 1.45 }}>
                                                        {ev.description}
                                                    </p>
                                                )}
                                                <ul className="program-card__meta">
                                                    <li><CalendarDays size={15} /> {fmtDate(ev.date)}</li>
                                                    <li><Clock size={15} /> {ev.startTime} – {ev.endTime}</li>
                                                    <li><MapPin size={15} /> {ev.campus} · {ev.venue}</li>
                                                    <li><Users size={15} /> {ev.registeredCount ?? 0}/{ev.capacity} registered · {ev.organizer}</li>
                                                    {ev.prizePool && (
                                                        <li><Trophy size={15} /> Prize: {ev.prizePool}</li>
                                                    )}
                                                </ul>
                                                <div style={{ marginTop: 'auto', paddingTop: '0.65rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
                                                    <p className="program-card__price">{feeLabel}</p>
                                                    {ev.isRegistered ? (
                                                        <button
                                                            type="button"
                                                            className="btn btn--danger"
                                                            disabled={busyId === ev.id}
                                                            onClick={() => handleUnregister(ev)}
                                                        >
                                                            <XCircle size={15} />
                                                            {busyId === ev.id ? 'Cancelling…' : 'Cancel Entry'}
                                                        </button>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            className="btn btn--maroon"
                                                            disabled={busyId === ev.id || full}
                                                            onClick={() => handleRegister(ev)}
                                                        >
                                                            {busyId === ev.id ? 'Registering…' : full ? 'Event Full' : 'Register Now'}
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>
                        )}
                    </>
                )}
            </main>

            <Footer />
        </div>
    );
}
