import { useLocation, useNavigate, Link } from 'react-router-dom';
import { Plus, CalendarDays, Clock, MapPin, Users } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import { useAsync } from '../../hooks/useAsync';
import { getCurrentUser } from '../../api/users';
import { getMyPrograms } from '../../api/programs';
import campusImg from '../../assets/home-campus.jpg';
import '../../styles/home.css';
import '../../styles/coach.css';

const fmtDate = (d) =>
    new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

function ProgramCard({ p }) {
    const where = [p.university, p.whereLabel, p.floor && `Floor ${p.floor}`, p.room && `Room ${p.room}`]
        .filter(Boolean).join(' · ');

    return (
        <article className="program-card">
            <div className="program-card__img" style={{ backgroundImage: `url(${p.image})` }}>
                <span className="chip"><i className="chip__dot" />{p.categoryLabel}</span>
            </div>
            <div className="program-card__body">
                <h3>{p.title}</h3>
                <ul className="program-card__meta">
                    <li><CalendarDays size={15} /> {fmtDate(p.startDate)} - {fmtDate(p.endDate)}</li>
                    <li><Clock size={15} /> {p.days.join(', ')} · {p.startTime} - {p.endTime}</li>
                    <li><MapPin size={15} /> {where}</li>
                    {/* <li><Users size={15} /> {p.capacity} students · {p.sessions} sessions</li> */}
                    <li><Users size={15} /> {p.enrolledCount != null ? `${p.enrolledCount}/${p.capacity}` : p.capacity} students · {p.sessions} sessions
                    </li>
                </ul>
                <p className="program-card__price">{Number(p.cost).toFixed(2)} EGP</p>
            </div>
        </article>
    );
}

export default function CoachHome() {
    const navigate = useNavigate();
    const location = useLocation();
    const { data: user, loading: userLoading, error: userError, reload: reloadUser } = useAsync(getCurrentUser, null);
    const { data: programs, loading, error, reload } = useAsync(getMyPrograms, []);

    const failed = userError || error;
    const retry = () => { reloadUser(); reload(); };

    return (
        <div className="home coach-home" style={{ '--home-img': `url(${campusImg})` }}>
            <Header user={user} homePath="/coach/home" />

            <main className="container coach-home__main">
                {userLoading || loading || failed ? (
                    <PageStatus loading={userLoading || loading} error={failed} onRetry={retry} />
                ) : (
                    <>
                        <section className="coach-hero">
                            <div>
                                <h1 className="greeting__title">
                                    Hello {user.name || user.fullName} <span aria-hidden="true">👋</span>
                                </h1>
                                <p className="coach-hero__sub">
                                    {programs.length === 0
                                        ? 'You have not posted any programs yet.'
                                        : `You have ${programs.length} ${programs.length === 1 ? 'program' : 'programs'} posted.`}
                                </p>
                            </div>

                            <button
                                type="button"
                                className="btn btn--maroon coach-hero__btn"
                                onClick={() => navigate('/coach/programs/new')}
                            >
                                <Plus size={18} strokeWidth={2} /> Add Program
                            </button>
                        </section>

                        {location.state?.message && (
                            <p className="auth__notice" role="status">{location.state.message}</p>
                        )}

                        <section>
                            <div className="upcoming__head">
                                <h2 className="section-title">My Programs</h2>
                                <span className="pass-pill">{programs.length} Posted</span>
                            </div>

                            {programs.length === 0 ? (
                                <div className="upcoming__empty">
                                    <p>Your posted programs will appear here.</p>
                                    <Link to="/coach/programs/new" className="btn btn--maroon">Add your first program</Link>
                                </div>
                            ) : (
                                <div className="program-grid">
                                    {programs.map((p) => <ProgramCard key={p.id} p={p} />)}
                                </div>
                            )}
                        </section>
                    </>
                )}
            </main>

            <Footer />
        </div>
    );
}