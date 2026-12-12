import { useMemo, useState, useCallback } from 'react';
import { Gift, Check, Tag } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import Modal from '../../components/Modal';

import { useAsync } from '../../hooks/useAsync';
import { usePoints } from '../../hooks/usePoints';
import { getCurrentUser } from '../../api/users';
import { getBookings } from '../../api/bookings';
import { getOffers, audienceAllows, appliesToLabel } from '../../api/offers';
import { summarize, rewardStatus, POINTS_PER_SESSION } from '../../utils/accountState';
import '../../styles/account.css';
import { notify } from '../../utils/notify';

export default function Rewards() {
    const { data: user, loading: userLoading, error: userError, reload: reloadUser } = useAsync(getCurrentUser, null);
    const { data: bookings, loading, error, reload } = useAsync(getBookings, []);
    const { data: offers, loading: offersLoading, error: offersError, reload: reloadOffers } = useAsync(getOffers, []);

    const stats = useMemo(() => summarize(bookings), [bookings]);
    const reward = useMemo(() => rewardStatus(stats.finished, user?.bonusPoints), [stats.finished, user?.bonusPoints]);
    const points = usePoints(user, reward.points);

    // only offers meant for this user
    const visibleOffers = useMemo(() => offers.filter((o) => audienceAllows(o, user?.role)), [offers, user]);

    const [dialog, setDialog] = useState(null); // { type: 'confirm', offer } | { type: 'done', claim }
    const [claimError, setClaimError] = useState(null);
    const [claiming, setClaiming] = useState(false);
    const closeDialog = useCallback(() => { setDialog(null); setClaimError(null); }, []);

    const confirmClaim = async () => {
        if (!dialog?.offer || claiming) return;
        setClaimError(null);
        setClaiming(true);
        try {
            let issuedCode = dialog.offer.code || null;
            if (window.TripleG1D_API?.redeemReward && /^\d+$/.test(String(dialog.offer.id))) {
                const res = await window.TripleG1D_API.redeemReward(dialog.offer.id);
                issuedCode = res?.code || issuedCode;
            }
            let claim;
            try {
                claim = points.claim(dialog.offer);
            } catch {
                claim = {
                    offerId: dialog.offer.id,
                    title: dialog.offer.title,
                    code: issuedCode,
                };
            }
            if (issuedCode) claim = { ...claim, code: issuedCode };
            notify({
                kind: 'info',
                title: 'Offer claimed',
                text: `You claimed ${dialog.offer.title}${claim.code ? `. Your code: ${claim.code}` : ''}.`,
                to: '/rewards',
            });
            reloadOffers();
            reloadUser();
            setDialog({ type: 'done', claim });
        } catch (err) {
            setClaimError(err.message);
        } finally {
            setClaiming(false);
        }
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
                        <section className="card">
                            <h2 className="acct-card__title">Offers</h2>
                            {visibleOffers.length === 0 ? (
                                <div className="acct-empty"><p>No offers right now. Check back soon.</p></div>
                            ) : (
                                <div className="offer-grid" style={{ overflowY: 'auto', maxHeight: 'calc(100vh - 30rem)', minHeight: '14rem' }}>
                                    {visibleOffers.map((o) => {
                                        const claimed = Boolean(o.claimed) || Boolean(points.claims.find((c) => c.offerId === o.id));
                                        const missing = o.pointsCost - points.available;
                                        return (
                                            <article key={o.id} className={`offer-card${claimed ? ' offer-card--claimed' : ''}`}>
                                                <span className="offer-card__icon"><Tag size={20} strokeWidth={1.8} /></span>
                                                <div className="offer-card__body">
                                                    <h3>{o.title}</h3>
                                                    {o.description && <p>{o.description}</p>}
                                                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.45rem' }}>
                                                        <span className="offer-card__cost">{o.pointsCost} points</span>
                                                        <span className="acct-chip" style={{ fontSize: '.7rem', padding: '.1rem .55rem' }}>
                                                            {appliesToLabel(o.appliesTo)}
                                                        </span>
                                                    </div>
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
                    </>
                )}
            </main>

            <Footer />

            {/* confirm, then show that the offer is claimed */}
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
                            <button type="button" className="btn btn--white" disabled={claiming} onClick={closeDialog}>Cancel</button>
                            <button type="button" className="btn btn--maroon" disabled={claiming} onClick={confirmClaim}>
                                {claiming ? 'Claiming…' : 'Claim'}
                            </button>
                        </div>
                    </div>
                )}

                {dialog?.type === 'done' && (
                    <div className="xmodal__form">
                        <p className="xmodal__text">
                            You claimed <strong>{dialog.claim.title}</strong>. The points were deducted from your balance.
                        </p>
                        <div className="xmodal__actions">
                            <button type="button" className="btn btn--maroon" onClick={closeDialog}>Done</button>
                        </div>
                    </div>
                )}
            </Modal>
        </div>
    );
}