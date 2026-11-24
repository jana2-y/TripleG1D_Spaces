import { Link, useLocation } from 'react-router-dom';
import {
    ShieldCheck, Building2, CalendarDays, Trophy, Gift, Users, SlidersHorizontal,
    ChevronRight, CheckCircle2,
} from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import { useAsync } from '../../hooks/useAsync';
import { getCurrentUser } from '../../api/users';
import { getOperationsAnalytics, getAllUsers } from '../../api/operations';
import { getEvents } from '../../api/events';
import '../../styles/account.css';
import '../../styles/login.css';
import '../../styles/admin.css';

const ACTIONS = [
    { to: '/admin/facilities/new', title: 'Add Facility', text: 'Courts, halls, labs and rooms', Icon: Building2 },
    { to: '/admin/events/new', title: 'Add Event', text: 'Showcases, workshops and matchdays', Icon: CalendarDays },
    { to: '/admin/tournaments/new', title: 'Add Tournament', text: 'Schedule a campus tournament', Icon: Trophy },
    { to: '/admin/offers/new', title: 'Add Offer', text: 'Point-based discounts for members', Icon: Gift },
];

const LINKS = [
    { to: '/admin/users', title: 'Registered Users', text: 'Students, staff, external users and coaches', Icon: Users },
    { to: '/admin/facilities', title: 'Manage Facilities', text: 'Add, edit, delete, open, close or reserve facilities', Icon: SlidersHorizontal },
    { to: '/admin/events', title: 'Manage Events', text: 'See every event, filter by campus and status', Icon: CalendarDays },
    { to: '/admin/tournaments', title: 'Manage Tournaments', text: 'See every tournament, filter by campus and status', Icon: Trophy },
];

function NavCard({ to, title, text, Icon }) {
    return (
        <Link to={to} className="bk-item">
            <span className="bk-item__icon"><Icon size={26} strokeWidth={1.6} /></span>
            <span className="bk-item__text">
                <strong>{title}</strong>
                <small>{text}</small>
            </span>
            <ChevronRight className="bk-item__arrow" size={22} strokeWidth={1.8} />
        </Link>
    );
}

export default function AdminHome() {
    const location = useLocation();
    const { data: user, loading: userLoading, error: userError, reload: reloadUser } = useAsync(getCurrentUser, null);
    const { data: ops, loading, error, reload: reloadOps } = useAsync(getOperationsAnalytics, null);
    const { data: usersList, reload: reloadUsers } = useAsync(getAllUsers, []);
    const { data: eventsList, reload: reloadEvents } = useAsync(getEvents, []);

    const fin = ops?.financialSummary ?? {};
    const summary = ops?.operationsSummary ?? {};
    const facilities = ops?.facilityHealthTracker ?? [];

    const activeFacilities = facilities.filter((f) => f.venueState === 'OPEN').length;
    const tournaments = eventsList.filter((e) => e.category === 'TOURNAMENT').length;
    const events = eventsList.length - tournaments;

    const failed = userError || error;
    const retry = () => { reloadUser(); reloadOps(); reloadUsers(); reloadEvents(); };

    return (
        <div className="acct adm">
            <Header user={user} homePath="/admin/home" />

            <main className="container acct__main">
                <div>
                    <h1 className="acct__title">Admin Console</h1>
                    <p className="acct__sub">Revenue, platform numbers and everything you manage.</p>
                </div>

                {userLoading || loading || failed ? (
                    <PageStatus loading={userLoading || loading} error={failed} onRetry={retry} />
                ) : (
                    <>
                        {location.state?.message && (
                            <p className="auth__notice" role="status" style={{ display: 'flex', alignItems: 'center', gap: '.45rem' }}>
                                <CheckCircle2 size={18} /> {location.state.message}
                            </p>
                        )}

                        <section className="wallet-balance">
                            <span className="wallet-balance__icon"><ShieldCheck size={26} strokeWidth={1.8} /></span>
                            <div>
                                <p className="wallet-balance__label">Gross Booking Revenue</p>
                                <p className="wallet-balance__value">
                                    EGP {Number(fin.grossRevenueEGP || 0).toFixed(2)}
                                </p>
                            </div>
                            <div className="wallet-balance__side">
                                <span>20% Maintenance Cut: <b>EGP {Number(fin.maintenanceFundCut20PercentEGP || 0).toFixed(2)}</b></span>
                                <span>Net University Revenue: <b>EGP {Number(fin.netUniversityRevenueEGP || 0).toFixed(2)}</b></span>
                            </div>
                        </section>

                        <section className="adm-stats" aria-label="Platform metrics">
                            <div className="acct-stat"><b>{summary.totalUsers ?? usersList.length}</b><span>Registered Users</span></div>
                            <div className="acct-stat"><b>{activeFacilities}</b><span>Active Facilities</span></div>
                            <div className="acct-stat"><b>{summary.totalPrograms ?? 0}</b><span>Training Programs</span></div>
                            <div className="acct-stat"><b>{events}</b><span>Events</span></div>
                            <div className="acct-stat"><b>{tournaments}</b><span>Tournaments</span></div>
                        </section>

                        <section>
                            <h2 className="acct-card__title">Add new</h2>
                            <div className="bk-list adm-home-list">
                                {ACTIONS.map((a) => <NavCard key={a.to} {...a} />)}
                            </div>
                        </section>

                        <section>
                            <h2 className="acct-card__title">Manage</h2>
                            <div className="bk-list adm-home-list">
                                {LINKS.map((a) => <NavCard key={a.to} {...a} />)}
                            </div>
                        </section>
                    </>
                )}
            </main>

            <Footer />
        </div>
    );
}