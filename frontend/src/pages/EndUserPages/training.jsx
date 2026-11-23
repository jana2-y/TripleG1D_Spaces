import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Dumbbell, CalendarDays, Clock, MapPin, Users, UserCheck, FolderOpen } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import { useAsync } from '../../hooks/useAsync';
import { getCurrentUser } from '../../api/users';
import { getAllPrograms } from '../../api/programs';
import { fmtDate, whereOf, isCompleted, money } from '../../utils/programs';
import { PROGRAM_CAMPUSES, matchCampus } from '../../utils/programFilters';
import '../../styles/history.css';
import '../../styles/coach.css';

export default function Training() {
    const { data: user, loading: userLoading, error: userError, reload: reloadUser } = useAsync(getCurrentUser, null);
    const { data: allPrograms, loading, error, reload } = useAsync(getAllPrograms, []);

    const [campusFilter, setCampusFilter] = useState('ALL');

    // only active programs are shown here
    const programs = useMemo(() => allPrograms.filter((p) => !isCompleted(p)), [allPrograms]);
    const filtered = useMemo(() => programs.filter((p) => matchCampus(p, campusFilter)), [programs, campusFilter]);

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
                        <h1 className="history__title">Programs</h1>
                    </div>
                    <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
                        <Link to="/my-programs" className="btn btn--sand">
                            <FolderOpen size={16} /> My Activities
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
                            {PROGRAM_CAMPUSES.map((c) => {
                                const active = campusFilter === c.key;
                                const count = programs.filter((p) => matchCampus(p, c.key)).length;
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

                        {filtered.length === 0 ? (
                            <div className="history__empty">No active programs found for this campus filter.</div>
                        ) : (
                            <div className="program-grid">
                                {filtered.map((p) => (
                                    <article key={p.id} className="program-card">
                                        <div className="program-card__img" style={{ backgroundImage: `url(${p.image})` }}>
                                            <span className="chip"><i className="chip__dot" />{p.categoryLabel}</span>
                                        </div>
                                        <div className="program-card__body" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                                            <h3>{p.title}</h3>
                                            {p.description && (
                                                <p style={{ fontSize: '0.83rem', color: 'var(--muted)', lineHeight: 1.45 }}>{p.description}</p>
                                            )}
                                            <ul className="program-card__meta">
                                                <li><UserCheck size={15} /> {p.coachName || 'Campus Coach'}</li>
                                                <li><CalendarDays size={15} /> {fmtDate(p.startDate)} – {fmtDate(p.endDate)}</li>
                                                <li><Clock size={15} /> {(p.days || []).join(', ')} · {p.startTime} – {p.endTime}</li>
                                                <li><MapPin size={15} /> {whereOf(p)}</li>
                                                <li><Users size={15} /> {p.enrolledCount ?? 0}/{p.capacity} enrolled · {p.sessions} sessions</li>
                                            </ul>
                                            <div style={{ marginTop: 'auto', paddingTop: '0.65rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
                                                <p className="program-card__price">{money(p.cost)}</p>
                                                <Link to={`/programs/${p.id}`} className="btn btn--maroon">Details</Link>
                                            </div>
                                        </div>
                                    </article>
                                ))}
                            </div>
                        )}
                    </>
                )}
            </main>

            <Footer />
        </div>
    );
}