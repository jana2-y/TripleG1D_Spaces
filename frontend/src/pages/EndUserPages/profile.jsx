import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Hash, MapPin, Phone, GraduationCap, LogOut, Wallet, Gift, TriangleAlert, Settings, ShieldCheck, Wrench } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';

import { useAsync } from '../../hooks/useAsync';
import { getCurrentUser } from '../../api/users';
import { getBookings } from '../../api/bookings';
import { logout } from '../../api/auth';
import { campusLabel } from '../../api/adapters';
import { summarize } from '../../utils/accountState';
import '../../styles/account.css';

const ROLE_LABELS = {
    STUDENT: 'Student',
    STAFF: 'Staff',
    COACH: 'Coach',
    EXTERNAL_GUEST: 'External guest',
    ADMIN: 'Admin',
    FACILITY_STAFF: 'Facility Staff',
};

const initials = (name = '') =>
    name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('') || '?';

export default function Profile() {
    const navigate = useNavigate();
    const { data: user, loading, error, reload } = useAsync(getCurrentUser, null);
    const { data: bookings } = useAsync(getBookings, []);
    const stats = useMemo(() => summarize(bookings), [bookings]);

    const signOut = () => {
        logout();
        navigate('/login', { replace: true });
    };

    const banned = user?.bannedUntil && new Date(user.bannedUntil) > new Date();
    const details = user
        ? [
            { Icon: Mail, label: 'Email', value: user.email },
            { Icon: Hash, label: 'University ID', value: user.universityId },
            { Icon: GraduationCap, label: 'Faculty', value: user.faculty },
            { Icon: MapPin, label: 'Campus', value: user.campus ? campusLabel(user.campus) : null },
            { Icon: Phone, label: 'Phone', value: user.phone },
        ].filter((d) => d.value)
        : [];

    return (
        <div className="acct">
            <Header user={user} />

            <main className="container acct__main">
                {loading || error ? (
                    <PageStatus loading={loading} error={error} onRetry={reload} />
                ) : (
                    <>
                        <section className="acct-hero">
                            <span className="acct-avatar" aria-hidden="true">{initials(user.fullName)}</span>
                            <div className="acct-hero__text">
                                <h1 className="acct__title">{user.fullName}</h1>
                                <p className="acct__sub">
                                    <span className="acct-chip">{ROLE_LABELS[user.role] ?? user.role}</span>
                                    {user.campus && <span>{campusLabel(user.campus)}</span>}
                                </p>
                            </div>
                            <button type="button" className="btn btn--danger acct-hero__out" onClick={signOut}>
                                <LogOut size={16} strokeWidth={2} /> Sign out
                            </button>
                        </section>

                        {(banned || Number(user.penaltyFee) > 0) && (
                            <p className="acct-alert" role="alert">
                                <TriangleAlert size={18} strokeWidth={1.8} />
                                {banned
                                    ? `New bookings are paused until ${new Date(user.bannedUntil).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })} because of a late cancellation.`
                                    : `A ${user.penaltyFee} EGP penalty fee will be added to your next booking.`}
                            </p>
                        )}

                        <section className="acct-stats" aria-label="Booking summary">
                            <div className="acct-stat"><b>{stats.total}</b><span>Total bookings</span></div>
                            <div className="acct-stat"><b>{stats.upcoming}</b><span>Upcoming</span></div>
                            <div className="acct-stat"><b>{stats.finished}</b><span>Completed</span></div>
                            <div className="acct-stat"><b>{stats.cancelled}</b><span>Cancelled</span></div>
                        </section>

                        <div className="acct-grid">
                            <section className="card">
                                <h2 className="acct-card__title">Account details</h2>
                                <dl className="acct-details">
                                    {details.map(({ Icon, label, value }) => (
                                        <div key={label} className="acct-details__row">
                                            <dt><Icon size={15} strokeWidth={1.8} /> {label}</dt>
                                            <dd>{value}</dd>
                                        </div>
                                    ))}
                                </dl>
                            </section>

                            <section className="card">
                                <h2 className="acct-card__title">Shortcuts</h2>
                                <div className="acct-links">
                                    <Link to="/wallet" className="acct-link">
                                        <Wallet size={20} strokeWidth={1.8} />
                                        <span><strong>Wallet</strong><small>{Number(user.universityCredit).toFixed(2)} EGP available</small></span>
                                    </Link>
                                    <Link to="/rewards" className="acct-link">
                                        <Gift size={20} strokeWidth={1.8} />
                                        <span><strong>Rewards</strong><small>Points, tiers and discounts</small></span>
                                    </Link>
                                    <Link to="/past-bookings" className="acct-link">
                                        <Hash size={20} strokeWidth={1.8} />
                                        <span><strong>Bookings history</strong><small>Active, finished and cancelled</small></span>
                                    </Link>
                                    <Link to="/settings" className="acct-link">
                                        <Settings size={20} strokeWidth={1.8} />
                                        <span><strong>Settings</strong><small>Edit profile, campus &amp; password</small></span>
                                    </Link>
                                    {user.role === 'ADMIN' && (
                                        <Link to="/admin/home" className="acct-link">
                                            <ShieldCheck size={20} strokeWidth={1.8} />
                                            <span><strong>Admin Console</strong><small>Analytics, venues &amp; rewards</small></span>
                                        </Link>
                                    )}
                                    {(user.role === 'STAFF' || user.role === 'FACILITY_STAFF' || user.role === 'ADMIN') && (
                                        <Link to="/facility/home" className="acct-link">
                                            <Wrench size={20} strokeWidth={1.8} />
                                            <span><strong>Facility Operations</strong><small>Tasks, check-in &amp; venue state</small></span>
                                        </Link>
                                    )}
                                </div>
                            </section>
                        </div>
                    </>
                )}
            </main>

            <Footer />
        </div>
    );
}