import { useMemo, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Gift, Check, Ticket, Copy, Tag } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import Modal from '../../components/Modal';

import { useAsync } from '../../hooks/useAsync';
import { usePoints } from '../../hooks/usePoints';
import { getCurrentUser } from '../../api/users';
import { getBookings } from '../../api/bookings';
import { getOffers, isExpired, audienceAllows } from '../../api/offers';
import { summarize, rewardStatus, POINTS_PER_SESSION } from '../../utils/accountState';
import '../../styles/account.css';

export default function Rewards() {
    const { data: user, loading: userLoading, error: userError, reload: reloadUser } = useAsync(getCurrentUser, null);
    const { data: bookings, loading, error, reload } = useAsync(getBookings, []);
    const { data: offers, loading: offersLoading, error: offersError, reload: reloadOffers } = useAsync(getOffers, []);

    const stats = useMemo(() => summarize(bookings), [bookings]);
    const reward = useMemo(() => rewardStatus(stats.finished, user?.bonusPoints), [stats.finished, user?.bonusPoints]);
    const points = usePoints(user, reward.points);

    // only offers meant for this user, and codes that have not expired
    const visibleOffers = useMemo(() => offers.filter((o) => audienceAllows(o, user?.role)), [offers, user]);
    const liveClaims = useMemo(() => points.claims.filter((c) => !isExpired(c.expiresAt)), [points.claims]);

    const [dialog, setDialog] = useState(null); // { type: 'confirm', offer } | { type: 'done', claim }
    const [claimError, setClaimError] = useState(null);
    const [copied, setCopied] = useState('');
    const closeDialog = useCallback(() => { setDialog(null); setClaimError(null); }, []);

    const confirmClaim = () => {
        try {
            const claim = points.claim(dialog.offer);
            setDialog({ type: 'done', claim });
        } catch (err) {
            setClaimError(err.message);
        }
    };

    const copy = async (code) => {
        try {
            await navigator.clipboard.writeText(code);
            setCopied(code);
            setTimeout(() => setCopied(''), 1500);
        } catch { /* clipboard blocked */ }
    };

    const failed = userError || error || offersError;
    const retry = () => { reloadUser(); reload(); reloadOffers(); };

    return (
        <div className="acct">
            <Header user={user} />

            <main className="container acct__main">
                <div>
                    <h1 className="acct__title">Rewards</h1>
                    <p className="acct__sub">Earn {POINTS_PER_SESSION} points for every completed session and program enrollment.</p>
                </div>

                {userLoading || loading || offersLoading || failed ? (
                    <PageStatus loading={userLoading || loading || offersLoading} error={failed} onRetry={retry} />
                ) : (
                    <>
                        <section className="reward-hero">
                            <div className="reward-hero__top">
                                <span className="reward-hero__icon"><Gift size={26} strokeWidth={1.8} /></span>
                                <div>
                                    <p className="reward-hero__label">Your points</p>
                                    <p className="reward-hero__points">{points.available}</p>
                                </div>
                            </div>

                            <p className="reward-hero__hint">
                                {points.earned} earned from {stats.finished} completed {stats.finished === 1 ? 'session' : 'sessions'}
                                {points.spent > 0 && <> · {points.spent} used</>}
                            </p>

                        </section>

                        {/* ----- offers posted by the admin ----- */}
                        <section>
                            <h2 className="acct-card__title">Offers</h2>
                            {visibleOffers.length === 0 ? (
                                <div className="card acct-empty"><p>No offers right now. Check back soon.</p></div>
                            ) : (
                                <div className="offer-grid">
                                    {visibleOffers.map((o) => {
                                        const claimed = points.claims.find((c) => c.offerId === o.id);
                                        const missing = o.pointsCost - points.available;
                                        return (
                                            <article key={o.id} className={`offer-card${claimed ? ' offer-card--claimed' : ''}`}>
                                                <span className="offer-card__icon"><Tag size={20} strokeWidth={1.8} /></span>
                                                <div className="offer-card__body">
                                                    <h3>{o.title}</h3>
                                                    {o.description && <p>{o.description}</p>}
                                                    <span className="offer-card__cost">{o.pointsCost} points</span>
                                                </div>

                                                {claimed ? (
                                                    <span className="offer-card__done"><Check size={15} strokeWidth={2.4} /> Claimed</span>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        className="btn btn--maroon"
                                                        disabled={missing > 0}
                                                        onClick={() => setDialog({ type: 'confirm', offer: o })}
                                                    >
                                                        {missing > 0 ? `Need ${missing} more points` : 'Claim'}
                                                    </button>
                                                )}
                                            </article>
                                        );
                                    })}
                                </div>
                            )}
                        </section>

                        <section className="card">
                            <h2 className="acct-card__title">Your codes</h2>

                            {liveClaims.length === 0 && !user?.discountCode ? (
                                <div className="acct-empty">
                                    <p>No codes yet.</p>
                                    <small>Claim an offer above, or book a session to earn more points.</small>
                                    <Link to="/booking" className="btn btn--maroon">Book a session</Link>
                                </div>
                            ) : (
                                <div className="code-list">
                                    {liveClaims.map((c) => (
                                        <div key={c.code} className={`code-item${c.used ? ' code-item--used' : ''}`}>
                                            <Ticket size={20} strokeWidth={1.8} />
                                            <div>
                                                <strong>{c.code}</strong>
                                                <small>{c.title} · {c.used ? 'Used' : 'One-time use'}</small>
                                            </div>
                                            {!c.used && (
                                                <button type="button" className="acct-edit" onClick={() => copy(c.code)}>
                                                    <Copy size={13} strokeWidth={2} /> {copied === c.code ? 'Copied' : 'Copy'}
                                                </button>
                                            )}
                                        </div>
                                    ))}

                                    {user?.discountCode && (
                                        <div className="code-item">
                                            <Ticket size={20} strokeWidth={1.8} />
                                            <div>
                                                <strong>{user.discountCode}</strong>
                                                <small>20% off your next booking before 17:00. Applied automatically at checkout.</small>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </section>
                    </>
                )}
            </main>

            <Footer />

            {/* confirm, then show the one-time code */}
            <Modal
                open={!!dialog}
                title={dialog?.type === 'done' ? 'Offer claimed' : 'Claim this offer?'}
                onClose={closeDialog}
            >
                {dialog?.type === 'confirm' && (
                    <div className="xmodal__form">
                        <p className="xmodal__text">
                            <strong>{dialog.offer.title}</strong> costs <strong>{dialog.offer.pointsCost} points</strong>.
                            You can claim each offer only once, and the points are deducted right away.
                        </p>
                        {claimError && <p className="auth__error" role="alert">{claimError}</p>}
                        <div className="xmodal__actions">
                            <button type="button" className="btn btn--white" onClick={closeDialog}>Cancel</button>
                            <button type="button" className="btn btn--maroon" onClick={confirmClaim}>Claim</button>
                        </div>
                    </div>
                )}

                {dialog?.type === 'done' && (
                    <div className="xmodal__form">
                        <p className="xmodal__text">Your one-time code for <strong>{dialog.claim.title}</strong>:</p>
                        <div className="code-big">{dialog.claim.code}</div>
                        <p className="xmodal__text xmodal__text--muted">
                            It can be used once. You can find it again under "Your codes".
                        </p>
                        <div className="xmodal__actions">
                            <button type="button" className="btn btn--white" onClick={() => copy(dialog.claim.code)}>
                                <Copy size={15} /> {copied === dialog.claim.code ? 'Copied' : 'Copy code'}
                            </button>
                            <button type="button" className="btn btn--maroon" onClick={closeDialog}>Done</button>
                        </div>
                    </div>
                )}
            </Modal>
        </div>
    );
}