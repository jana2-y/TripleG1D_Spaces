import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FolderOpen, CalendarDays, Clock, MapPin, Users, UserCheck, Dumbbell, XCircle, CheckCircle2 } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import { useAsync } from '../../hooks/useAsync';
import { getCurrentUser } from '../../api/users';
import { getEnrolledPrograms, unenrollFromProgram } from '../../api/programs';
import '../../styles/history.css';
import '../../styles/coach.css';

const fmtDate = (d) =>
    new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

export default function MyPrograms() {
    const { data: user, loading: userLoading, error: userError, reload: reloadUser } = useAsync(getCurrentUser, null);
    const { data: enrollments, setData: setEnrollments, loading, error, reload } = useAsync(getEnrolledPrograms, []);

    const [busyId, setBusyId] = useState(null);
    const [notice, setNotice] = useState(null);
    const [actionError, setActionError] = useState(null);

    const handleUnenroll = async (program) => {
        setNotice(null);
        setActionError(null);
        setBusyId(program.id);
        try {
            const res = await unenrollFromProgram(program.id);
            setNotice(res?.message || `Unenrolled from ${program.title}.`);
            setEnrollments((prev) => prev.filter((p) => p.id !== program.id));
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
                            <FolderOpen size={16} strokeWidth={1.8} /> Member Portal • Active Rosters &amp; Syllabus
                        </p>
                        <h1 className="history__title">My Programs</h1>
                    </div>
                    <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
                        <Link to="/training" className="btn btn--maroon">
                            <Dumbbell size={16} /> Browse Programs
                        </Link>
                        {!loading && !error && (
                            <span className="total-pill"><i /> {enrollments.length} Enrolled</span>
                        )}
                    </div>
                </div>

                {userLoading || loading || failed ? (
                    <PageStatus loading={userLoading || loading} error={failed} onRetry={retry} />
                ) : (
                    <>
                        {notice && (
                            <p className="auth__notice" role="status" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <CheckCircle2 size={18} /> {notice}
                            </p>
                        )}
                        {actionError && <p className="auth__error" role="alert">{actionError}</p>}

                        {enrollments.length === 0 ? (
                            <div className="history__empty" style={{ display: 'grid', justifyItems: 'center', gap: '0.8rem' }}>
                                <p>You are not enrolled in any training programs yet.</p>
                                <Link to="/training" className="btn btn--maroon">Explore Training Programs</Link>
                            </div>
                        ) : (
                            <div className="program-grid">
                                {enrollments.map((p) => {
                                    const where = [p.university, p.whereLabel, p.floor && `Floor ${p.floor}`, p.room && `Room ${p.room}`]
                                        .filter(Boolean)
                                        .join(' · ');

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
                                                    <li><Users size={15} /> {p.sessions} sessions · Active Pass</li>
                                                </ul>
                                                <div style={{ marginTop: 'auto', paddingTop: '0.65rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
                                                    <p className="program-card__price">{Number(p.cost).toFixed(2)} EGP</p>
                                                    <button
                                                        type="button"
                                                        className="btn btn--danger"
                                                        disabled={busyId === p.id}
                                                        onClick={() => handleUnenroll(p)}
                                                    >
                                                        <XCircle size={15} />
                                                        {busyId === p.id ? 'Leaving…' : 'Drop Program'}
                                                    </button>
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
