import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Gift, Check, Ticket } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';

import { useAsync } from '../../hooks/useAsync';
import { getCurrentUser } from '../../api/users';
import { getBookings } from '../../api/bookings';
import { summarize, rewardStatus, TIERS, POINTS_PER_SESSION } from '../../utils/accountState';
import '../../styles/account.css';

export default function Rewards() {
    const { data: user, loading: userLoading, error: userError, reload: reloadUser } = useAsync(getCurrentUser, null);
    const { data: bookings, loading, error, reload } = useAsync(getBookings, []);

    const stats = useMemo(() => summarize(bookings), [bookings]);
    const reward = useMemo(() => rewardStatus(stats.finished), [stats.finished]);

    const failed = userError || error;
    const retry = () => { reloadUser(); reload(); };

    return (
        <div className="acct">
            <Header user={user} />

            <main className="container acct__main">
                <div>
                    <h1 className="acct__title">Rewards</h1>
                    <p className="acct__sub">Earn {POINTS_PER_SESSION} points for every completed session.</p>
                </div>

                {userLoading || loading || failed ? (
                    <PageStatus loading={userLoading || loading} error={failed} onRetry={retry} />
                ) : (
                    <>
                        <section className="reward-hero">
                            <div className="reward-hero__top">
                                <span className="reward-hero__icon"><Gift size={26} strokeWidth={1.8} /></span>
                                <div>
                                    <p className="reward-hero__label">Your points</p>
                                    <p className="reward-hero__points">{reward.points}</p>
                                </div>
                                <span className={`reward-tier reward-tier--${reward.current.key}`}>{reward.current.name}</span>
                            </div>

                            <div
                                className="reward-bar"
                                role="progressbar"
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-valuenow={Math.round(reward.progress * 100)}
                                aria-label="Progress to next tier"
                            >
                                <i style={{ width: `${Math.round(reward.progress * 100)}%` }} />
                            </div>
                            <p className="reward-hero__hint">
                                {reward.next
                                    ? `${reward.toNext} more points to reach ${reward.next.name} (${Math.ceil(reward.toNext / POINTS_PER_SESSION)} more sessions).`
                                    : 'You have reached the highest tier.'}
                            </p>
                        </section>

                        <div className="acct-grid">
                            <section className="card">
                                <h2 className="acct-card__title">Tiers</h2>
                                <ul className="acct-list">
                                    {TIERS.map((t) => {
                                        const reached = reward.points >= t.min;
                                        return (
                                            <li key={t.key} className={`acct-row ${reached ? '' : 'acct-row--locked'}`}>
                                                <span className="acct-row__icon">{reached ? <Check size={18} strokeWidth={2.2} /> : <Gift size={18} strokeWidth={1.8} />}</span>
                                                <div className="acct-row__body">
                                                    <strong>{t.name}</strong>
                                                    <small>{t.min === 0 ? 'Starting tier' : `${t.min} points (${t.min / POINTS_PER_SESSION} completed sessions)`}</small>
                                                </div>
                                                <div className="acct-row__end"><small>{reached ? 'Reached' : 'Locked'}</small></div>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </section>

                            <section className="card">
                                <h2 className="acct-card__title">Your discount</h2>
                                {user?.discountCode ? (
                                    <div className="reward-code">
                                        <Ticket size={22} strokeWidth={1.8} />
                                        <div>
                                            <strong>{user.discountCode}</strong>
                                            <small>20% off your next booking before 17:00. Applied automatically at checkout.</small>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="acct-empty">
                                        <p>No discount right now.</p>
                                        <small>If you do not book for 21 days, a 20% welcome-back code appears here.</small>
                                        <Link to="/booking" className="btn btn--maroon">Book a session</Link>
                                    </div>
                                )}
                            </section>
                        </div>
                    </>
                )}
            </main>

            <Footer />
        </div>
    );
}