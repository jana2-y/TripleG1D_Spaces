import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Dumbbell, CalendarDays, Clock, MapPin, Users, UserCheck, CheckCircle2, FolderOpen } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import { useAsync } from '../../hooks/useAsync';
import { getCurrentUser } from '../../api/users';
import { getAllPrograms, enrollInProgram } from '../../api/programs';
import '../../styles/history.css';
import '../../styles/coach.css';

const CAMPUSES = [
    { key: 'ALL', label: 'All Campuses' },
    { key: 'GIU', label: 'GIU' },
    { key: 'GUC', label: 'GUC' },
    { key: 'BERLIN', label: 'GIU Berlin' },
];

const fmtDate = (d) =>
    new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

export default function Training() {
    const { data: user, loading: userLoading, error: userError, reload: reloadUser } = useAsync(getCurrentUser, null);
    const { data: programs, setData: setPrograms, loading, error, reload } = useAsync(getAllPrograms, []);

    const [campusFilter, setCampusFilter] = useState('ALL');
    const [busyId, setBusyId] = useState(null);
    const [notice, setNotice] = useState(null);
    const [actionError, setActionError] = useState(null);

    const filtered = useMemo(() => {
        if (campusFilter === 'ALL') return programs;
        return programs.filter((p) => String(p.university).toUpperCase() === campusFilter);
    }, [programs, campusFilter]);

    const handleEnroll = async (program) => {
        setNotice(null);
        setActionError(null);
        setBusyId(program.id);
        try {
            const res = await enrollInProgram(program.id);
            setNotice(res?.message || `Successfully enrolled in ${program.title}!`);
            setPrograms((prev) =>
                prev.map((p) =>
                    p.id === program.id
                        ? {
                            ...p,
                            isEnrolled: true,
                            enrolledCount: (p.enrolledCount || 0) + 1,
                            spotsLeft: Math.max(0, (p.spotsLeft ?? p.capacity) - 1),
                        }
                        : p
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
                            <Dumbbell size={16} strokeWidth={1.8} /> Collegiate Coaching • Camps &amp; Clinics
                        </p>
                        <h1 className="history__title">Training Programs</h1>
                    </div>
                    <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
                        <Link to="/my-programs" className="btn btn--sand">
                            <FolderOpen size={16} /> My Programs
                        </Link>
                        {!loading && !error && (
                            <span className="total-pill"><i /> {filtered.length} Available</span>
                        )}
                    </div>
                </div>

                {userLoading || loading || failed ? (
                    <PageStatus loading={userLoading || loading} error={failed} onRetry={retry} />
                ) : (
                    <>
                        <div className="tabs" role="tablist" aria-label="Filter by campus">
                            {CAMPUSES.map((c) => {
                                const active = campusFilter === c.key;
                                const count = c.key === 'ALL'
                                    ? programs.length
                                    : programs.filter((p) => String(p.university).toUpperCase() === c.key).length;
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
                            <p className="auth__notice" role="status" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                                    <CheckCircle2 size={18} /> {notice}
                                </span>
                                <Link to="/my-programs" style={{ fontWeight: 700, textDecoration: 'underline' }}>View My Programs →</Link>
                            </p>
                        )}

                        {actionError && <p className="auth__error" role="alert">{actionError}</p>}

                        {filtered.length === 0 ? (
                            <div className="history__empty">No training programs found for this campus filter.</div>
                        ) : (
                            <div className="program-grid">
                                {filtered.map((p) => {
                                    const where = [p.university, p.whereLabel, p.floor && `Floor ${p.floor}`, p.room && `Room ${p.room}`]
                                        .filter(Boolean)
                                        .join(' · ');
                                    const full = (p.enrolledCount || 0) >= p.capacity;

                                    return (
                                        <article key={p.id} className="program-card">
                                            <div className="program-card__img" style={{ backgroundImage: `url(${p.image})` }}>
                                                <span className="chip"><i className="chip__dot" />{p.categoryLabel}</span>
                                            </div>
                                            <div className="program-card__body" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                                                <h3>{p.title}</h3>
                                                {p.description && (
                                                    <p style={{ fontSize: '0.83rem', color: 'var(--muted)', lineHeight: 1.45 }}>
                                                        {p.description}
                                                    </p>
                                                )}
                                                <ul className="program-card__meta">
                                                    <li><UserCheck size={15} /> {p.coachName || 'Campus Coach'}</li>
                                                    <li><CalendarDays size={15} /> {fmtDate(p.startDate)} – {fmtDate(p.endDate)}</li>
                                                    <li><Clock size={15} /> {(p.days || []).join(', ')} · {p.startTime} – {p.endTime}</li>
                                                    <li><MapPin size={15} /> {where}</li>
                                                    <li><Users size={15} /> {p.enrolledCount ?? 0}/{p.capacity} enrolled · {p.sessions} sessions</li>
                                                </ul>
                                                <div style={{ marginTop: 'auto', paddingTop: '0.65rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
                                                    <p className="program-card__price">{Number(p.cost).toFixed(2)} EGP</p>
                                                    {p.isEnrolled ? (
                                                        <Link to="/my-programs" className="btn btn--sand">
                                                            <CheckCircle2 size={16} /> Enrolled
                                                        </Link>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            className="btn btn--maroon"
                                                            disabled={busyId === p.id || full}
                                                            onClick={() => handleEnroll(p)}
                                                        >
                                                            {busyId === p.id ? 'Enrolling…' : full ? 'Full' : 'Enroll Now'}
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
