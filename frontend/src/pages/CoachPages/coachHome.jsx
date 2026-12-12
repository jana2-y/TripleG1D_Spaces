import { useLocation, Link } from 'react-router-dom';
import { Plus, LayoutGrid, CalendarRange, Users, Banknote, ClipboardList, Activity, CircleCheck } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import { useAsync } from '../../hooks/useAsync';
import { getCurrentUser } from '../../api/users';
import { getMyPrograms } from '../../api/programs';
import { money, programTotals, isCompleted } from '../../utils/programs';
import campusImg from '../../assets/image.png';
import '../../styles/home.css';
import '../../styles/coach.css';

export default function CoachHome() {
    const location = useLocation();
    const { data: user, loading: userLoading, error: userError, reload: reloadUser } = useAsync(getCurrentUser, null);
    const { data: programs, loading, error, reload } = useAsync(getMyPrograms, []);

    const failed = userError || error;
    const retry = () => { reloadUser(); reload(); };

    // revenue is shown in EGP, so programs priced in euros are left out of it
    const totals = programTotals((programs || []).filter((p) => !(p.currency === 'EUR' || p.university === 'BERLIN' || p.university === 'ULM')));
    const completed = (programs || []).filter(isCompleted).length;
    const active = (programs || []).length - completed;

    // enrolled students / capacity count active programs only (revenue still uses every program)
    const activeTotals = programTotals((programs || []).filter((p) => !isCompleted(p)));
    const fillPct = activeTotals.capacity ? Math.min(100, Math.round((activeTotals.enrolled / activeTotals.capacity) * 100)) : 0;

    return (
        <div className="home coach-home de" style={{ '--home-img': `url(${campusImg})` }}>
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
                                        : `Here's a quick look at your programs today · ${programs.length} posted`}
                                </p>
                            </div>
                        </section>

                        {location.state?.message && (
                            <p className="auth__notice" role="status">{location.state.message}</p>
                        )}

                        {/* ----- KPIs ----- */}
                        <section className="kpi-grid" aria-label="Key numbers">
                            <article className="kpi kpi--wide kpi--black">
                                <span className="kpi__icon"><Users size={20} /></span>
                                <p className="kpi__label">Total enrolled students</p>
                                <p className="kpi__value">{activeTotals.enrolled}<small> / {activeTotals.capacity}</small></p>
                                <div className="fill" aria-hidden="true"><span style={{ width: `${fillPct}%`, minWidth: fillPct ? undefined : 0 }} /></div>
                                <p className="kpi__note">{fillPct}% of active program seats are taken</p>
                            </article>

                            <article className="kpi kpi--wide kpi--red">
                                <span className="kpi__icon"><Banknote size={20} /></span>
                                <p className="kpi__label">Total revenue</p>
                                <p className="kpi__value">{money(totals.revenue)}</p>
                                <p className="kpi__note">From enrolled students</p>
                            </article>

                            <article className="kpi kpi--gold">
                                <span className="kpi__icon"><ClipboardList size={20} /></span>
                                <p className="kpi__label">Programs posted</p>
                                <p className="kpi__value">{programs.length}</p>
                                <p className="kpi__note">Visible to students</p>
                            </article>

                            <article className="kpi kpi--black">
                                <span className="kpi__icon"><Activity size={20} /></span>
                                <p className="kpi__label">Active programs</p>
                                <p className="kpi__value">{active}</p>
                                <p className="kpi__note">Running or starting soon</p>
                            </article>

                            <article className="kpi kpi--red">
                                <span className="kpi__icon"><CircleCheck size={20} /></span>
                                <p className="kpi__label">Completed programs</p>
                                <p className="kpi__value">{completed}</p>
                                <p className="kpi__note">End date has passed</p>
                            </article>
                        </section>

                        {/* ----- actions ----- */}
                        <nav className="action-grid" aria-label="Coach actions">
                            <Link to="/coach/programs/new" className="action action--primary">
                                <i className="action__icon"><Plus size={22} /></i>
                                <span><strong>Add program</strong><small>Post a new program</small></span>
                            </Link>
                            <Link to="/coach/programs" className="action">
                                <i className="action__icon"><LayoutGrid size={22} /></i>
                                <span><strong>My programs</strong><small>Details and enrolled students</small></span>
                            </Link>
                            <Link to="/coach/schedule" className="action">
                                <i className="action__icon"><CalendarRange size={22} /></i>
                                <span><strong>My schedule</strong><small>Your week at a glance</small></span>
                            </Link>
                        </nav>
                    </>
                )}
            </main>

            <Footer />
        </div>
    );
}