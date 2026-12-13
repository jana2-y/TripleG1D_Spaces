import { Link } from 'react-router-dom';
import {
    ShieldCheck, Building2, CalendarDays, Trophy, Gift, Users, SlidersHorizontal,
    ChevronRight, CheckCircle2, BarChart3,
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

const REPORT_LINKS = [
    { to: '/admin/reports', title: 'Reports', text: 'Bookings, revenue, users and activities by campus and period', Icon: BarChart3 },
];

// the university keeps 80%, 20% goes to the maintenance fund
const MAINTENANCE_RATE = 0.2;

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

    // Combined gross revenue across ALL paid sources: Bookings + Training Programs + Campus Events + Tournaments
    const bookingsRevenue = Number(fin.bookingsRevenueEGP ?? 0);
    const programsRevenue = Number(fin.programsRevenueEGP ?? fin.programRevenueEGP ?? summary.programsRevenueEGP ?? 0);
    const campusEventsRevenue = Number(fin.campusEventsRevenueEGP ?? fin.breakdown?.events ?? 0);
    const tournamentsRevenue = Number(fin.tournamentsRevenueEGP ?? fin.breakdown?.tournaments ?? 0);
    const eventsAndTournamentsRevenue =
        fin.eventsRevenueEGP !== undefined
            ? Number(fin.eventsRevenueEGP || 0)
            : campusEventsRevenue + tournamentsRevenue;
    const grossRevenue =
        fin.totalPlatformGrossRevenueEGP !== undefined
            ? Number(fin.totalPlatformGrossRevenueEGP || 0)
            : fin.grossRevenueEGP !== undefined
                ? Number(fin.grossRevenueEGP || 0)
                : bookingsRevenue + programsRevenue + eventsAndTournamentsRevenue;
    const maintenanceCut = Number((grossRevenue * MAINTENANCE_RATE).toFixed(2));
    const netRevenue = Number((grossRevenue - maintenanceCut).toFixed(2));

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
                        <section className="wallet-balance">
                            <span className="wallet-balance__icon"><ShieldCheck size={26} strokeWidth={1.8} /></span>
                            <div>
                                <p className="wallet-balance__label">Total Gross Revenue</p>
                                <p className="wallet-balance__value">
                                    EGP {grossRevenue.toFixed(2)}
                                </p>
                                <small style={{ display: 'block', marginTop: '0.2rem', fontSize: '0.78rem', opacity: 0.85 }}>
                                    Bookings EGP {bookingsRevenue.toFixed(2)} · Programs EGP {programsRevenue.toFixed(2)} · Events EGP {campusEventsRevenue.toFixed(2)} · Tournaments EGP {tournamentsRevenue.toFixed(2)}
                                </small>
                            </div>
                            <div className="wallet-balance__side">
                                <span>20% Maintenance Cut: <b>EGP {maintenanceCut.toFixed(2)}</b></span>
                                <span>Net University Revenue: <b>EGP {netRevenue.toFixed(2)}</b></span>
                            </div>
                        </section>

                        <section className="adm-stats" aria-label="Platform metrics">
                            <div className="acct-stat"><b>{usersList.filter((u) => ['STUDENT', 'STAFF', 'COACH', 'EXTERNAL_GUEST'].includes(u.role)).length}</b><span>Registered Users</span></div>
                            <div className="acct-stat"><b>{activeFacilities}</b><span>Active Facilities</span></div>
                            <div className="acct-stat"><b>{summary.totalPrograms ?? 0}</b><span>Programs</span></div>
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

                        <section>
                            <h2 className="acct-card__title">Reports</h2>
                            <div className="bk-list adm-home-list">
                                {REPORT_LINKS.map((a) => <NavCard key={a.to} {...a} />)}
                            </div>
                        </section>
                    </>
                )}
            </main>

            <Footer />
        </div>
    );
}