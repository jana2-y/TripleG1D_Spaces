import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Dumbbell, Users, UserCheck, FolderOpen, CheckCircle2 } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import { useAsync } from '../../hooks/useAsync';
import { getCurrentUser } from '../../api/users';
import { getAllPrograms } from '../../api/programs';
import { isCompleted } from '../../utils/programs';
import { PROGRAM_CAMPUSES, matchCampus } from '../../utils/programFilters';
import '../../styles/history.css';
import '../../styles/coach.css';

// no "All campuses" tab here, and the ULM Research Center tab is called "GU in ULM"
const CAMPUS_TABS = PROGRAM_CAMPUSES
    .filter((c) => c.key !== 'ALL')
    .map((c) => (/ulm/i.test(`${c.key} ${c.label}`) ? { ...c, label: 'GU in Ulm' } : c));

// true when the logged-in user is already enrolled in this program
const isEnrolled = (p) => Boolean(p.isEnrolled ?? p.enrolled ?? p.isRegistered ?? p.registered ?? p.alreadyEnrolled ?? p.joined);

export default function Training() {
    const { data: user, loading: userLoading, error: userError, reload: reloadUser } = useAsync(getCurrentUser, null);
    const { data: allPrograms, loading, error, reload } = useAsync(getAllPrograms, []);

    const [campusFilter, setCampusFilter] = useState('GIU');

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
                            <Dumbbell size={16} strokeWidth={1.8} /> Collegiate Coaching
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
                            {CAMPUS_TABS.map((c) => {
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
                            <div className="hrow-list">
                                {filtered.map((p) => (
                                    <article key={p.id} className="card hrow">
                                        <div className="hrow__img" style={{ backgroundImage: `url(${p.image})` }} />
                                        <div className="hrow__body">
                                            <h3>{p.title}</h3>
                                            <span className="hrow__cat">{p.categoryLabel}</span>
                                            <ul className="program-card__meta">
                                                <li><UserCheck size={15} /> {p.coachName || 'Campus Coach'}</li>
                                                <li><Users size={15} /> {p.enrolledCount ?? 0}/{p.capacity} students enrolled</li>
                                            </ul>
                                        </div>
                                        <div className="hrow__end" style={{ display: 'grid', justifyItems: 'center', gap: '0.35rem' }}>
                                            <Link to={`/programs/${p.id}`} className="btn btn--maroon">Details</Link>
                                            {isEnrolled(p) && (
                                                <small style={{ color: 'var(--ok, #1f7a4d)', fontSize: '0.75rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                                                    <CheckCircle2 size={13} /> Enrolled
                                                </small>
                                            )}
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