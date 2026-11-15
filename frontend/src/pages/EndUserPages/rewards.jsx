import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Gift, Check, Ticket, Sparkles, CheckCircle2 } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';

import { useAsync } from '../../hooks/useAsync';
import { getCurrentUser } from '../../api/users';
import { getBookings } from '../../api/bookings';
import { getRewards, redeemReward } from '../../api/rewards';
import { summarize, rewardStatus, TIERS, POINTS_PER_SESSION } from '../../utils/accountState';
import '../../styles/account.css';

export default function Rewards() {
    const { data: user, loading: userLoading, error: userError, reload: reloadUser } = useAsync(getCurrentUser, null);
    const { data: bookings, loading, error, reload } = useAsync(getBookings, []);
    const { data: rewardsData, reload: reloadRewards } = useAsync(getRewards, null);

    const [redeemingId, setRedeemingId] = useState(null);
    const [notice, setNotice] = useState(null);
    const [redeemError, setRedeemError] = useState(null);

    const stats = useMemo(() => summarize(bookings), [bookings]);
    const reward = useMemo(() => {
        const base = rewardStatus(stats.finished);
        const serverAvailable = rewardsData?.pointsSummary?.availablePoints;
        if (serverAvailable == null) return base;
        const points = serverAvailable;
        const index = TIERS.reduce((best, t, i) => (points >= t.min ? i : best), 0);
        const current = TIERS[index];
        const next = TIERS[index + 1] ?? null;
        const progress = next ? (points - current.min) / (next.min - current.min) : 1;
        return { points, current, next, progress, toNext: next ? next.min - points : 0 };
    }, [stats.finished, rewardsData]);

    const handleRedeem = async (item) => {
        setNotice(null);
        setRedeemError(null);
        setRedeemingId(item.id);
        try {
            const res = await redeemReward(item.id);
            setNotice(res?.message || `Redeemed ${item.title}!`);
            reloadUser();
            reloadRewards();
        } catch (err) {
            setRedeemError(err.message);
        } finally {
            setRedeemingId(null);
        }
    };

    const failed = userError || error;
    const retry = () => { reloadUser(); reload(); reloadRewards(); };
    const catalogItems = rewardsData?.items ?? [];

    return (
        <div className="acct">
            <Header user={user} />

            <main className="container acct__main">
                <div>
                    <h1 className="acct__title">Rewards</h1>
                    <p className="acct__sub">Earn {POINTS_PER_SESSION} points for every completed session and program enrollment.</p>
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

                        {notice && (
                            <p className="auth__notice" role="status" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                                <CheckCircle2 size={18} /> {notice}
                            </p>
                        )}
                        {redeemError && <p className="acct-alert" role="alert">{redeemError}</p>}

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
                                        <small>If you do not book for 21 days, a 20% welcome-back code appears here, or redeem one below.</small>
                                        <Link to="/booking" className="btn btn--maroon">Book a session</Link>
                                    </div>
                                )}
                            </section>
                        </div>

                        {catalogItems.length > 0 && (
                            <section className="card">
                                <h2 className="acct-card__title">Redeemable Rewards Catalog</h2>
                                <ul className="acct-list">
                                    {catalogItems.map((item) => {
                                        const canAfford = reward.points >= item.pointsCost && item.stock > 0;
                                        return (
                                            <li key={item.id} className="acct-row">
                                                <span className="acct-row__icon"><Sparkles size={18} strokeWidth={1.8} /></span>
                                                <div className="acct-row__body">
                                                    <strong>{item.title}</strong>
                                                    <small>{item.description} · {item.stock} left</small>
                                                </div>
                                                <div className="acct-row__end" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                                    <b>{item.pointsCost} pts</b>
                                                    <button
                                                        type="button"
                                                        className="btn btn--maroon"
                                                        disabled={!canAfford || redeemingId === item.id}
                                                        onClick={() => handleRedeem(item)}
                                                    >
                                                        {redeemingId === item.id ? 'Redeeming…' : 'Redeem'}
                                                    </button>
                                                </div>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </section>
                        )}
                    </>
                )}
            </main>

            <Footer />
        </div>
    );
}
