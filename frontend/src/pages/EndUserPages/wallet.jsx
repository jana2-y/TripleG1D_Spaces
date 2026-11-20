import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Wallet as WalletIcon, Receipt, Info, Gift, Coins } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import { Field, TextInput } from '../../components/AuthLayout';

import { useAsync } from '../../hooks/useAsync';
import { usePoints } from '../../hooks/usePoints';
import { getCurrentUser } from '../../api/users';
import { getBookings } from '../../api/bookings';
import { POINTS_PER_EGP } from '../../api/points';
import { getBookingState } from '../../utils/bookingState';
import { realBookings, summarize, formatDay, rewardStatus } from '../../utils/accountState';
import '../../styles/account.css';
export default function Wallet() {
    const { data: user, loading: userLoading, error: userError, reload: reloadUser } = useAsync(getCurrentUser, null);
    const { data: bookings, loading, error, reload } = useAsync(getBookings, []);

    const payments = useMemo(
        () =>
            realBookings(bookings)
                .filter((b) => b.price != null)
                .sort((a, b) => new Date(b.startsAt) - new Date(a.startsAt)),
        [bookings]
    );
    const stats = useMemo(() => summarize(bookings), [bookings]);

    // same points as the rewards page
    const earned = useMemo(() => rewardStatus(stats.finished, user?.bonusPoints).points, [stats.finished, user?.bonusPoints]);
    const points = usePoints(user, earned);

    const [amount, setAmount] = useState('');
    const [redeemError, setRedeemError] = useState(null);
    const [redeemOk, setRedeemOk] = useState(null);

    const isGuest = user?.role === 'EXTERNAL_GUEST';
    const baseCredit = isGuest ? 0 : Number(user?.universityCredit || 0);
    const balance = baseCredit + points.bonus;

    const entered = Number(amount);
    const valid = amount !== '' && Number.isInteger(entered) && entered > 0;
    const preview = valid ? (entered / POINTS_PER_EGP).toFixed(2) : '0.00';

    const redeem = (e) => {
        e.preventDefault();
        setRedeemOk(null);
        if (!valid) return setRedeemError('Enter a whole number of points.');
        if (entered > points.available) return setRedeemError(`You only have ${points.available} points available.`);
        try {
            const egp = points.redeem(entered);
            setRedeemError(null);
            setRedeemOk(`${entered} points redeemed. ${egp.toFixed(2)} EGP was added to your balance.`);
            setAmount('');
        } catch (err) {
            setRedeemError(err.message);
        }
    };

    const failed = userError || error;
    const retry = () => { reloadUser(); reload(); };

    return (
        <div className="acct">
            <Header user={user} />

            <main className="container acct__main">
                <div>
                    <h1 className="acct__title">Wallet</h1>
                    <p className="acct__sub">Your balance, your points and every payment made through TripleG1D.</p>
                </div>

                {userLoading || loading || failed ? (
                    <PageStatus loading={userLoading || loading} error={failed} onRetry={retry} />
                ) : (
                    <>
                        <section className="wallet-duo">
                            <div className="wallet-tile wallet-tile--main">
                                <span className="wallet-tile__icon"><WalletIcon size={24} strokeWidth={1.8} /></span>
                                <div>
                                    <p className="wallet-tile__label">Wallet balance</p>
                                    <p className="wallet-tile__value">{balance.toFixed(2)} EGP</p>
                                    <small className="wallet-tile__sub">Total spent: {stats.spent.toFixed(2)} EGP</small>
                                </div>
                            </div>

                            <div className="wallet-tile">
                                <span className="wallet-tile__icon"><Gift size={24} strokeWidth={1.8} /></span>
                                <div>
                                    <p className="wallet-tile__label">Total points</p>
                                    <p className="wallet-tile__value">{points.available}</p>
                                    <small className="wallet-tile__sub">
                                        {points.earned} earned{points.spent > 0 && <> · {points.spent} used</>}
                                    </small>
                                </div>
                            </div>
                        </section>

                        <p className="acct-note">
                            <Info size={16} strokeWidth={1.8} />
                            {isGuest
                                ? 'External users pay by card (Paymob or Stripe) at checkout. Redeemed points are added to your wallet balance.'
                                : 'Students and staff pay with university credit, which is issued by the university. Redeemed points are added on top of it.'}
                        </p>

                        {/* ----- redeem points ----- */}
                        <section className="card">
                            <h2 className="acct-card__title">Redeem points</h2>
                            <p className="redeem__rate">
                                <Coins size={16} strokeWidth={1.8} />
                                {POINTS_PER_EGP * 25} points = 25.00 EGP ({POINTS_PER_EGP} points = 1 EGP)
                            </p>

                            <form className="redeem" onSubmit={redeem}>
                                <Field label="Points to redeem" htmlFor="redeem-points">
                                    <TextInput
                                        id="redeem-points"
                                        type="number"
                                        min="1"
                                        step="1"
                                        inputMode="numeric"
                                        value={amount}
                                        onChange={(e) => { setAmount(e.target.value); setRedeemError(null); setRedeemOk(null); }}
                                    />
                                </Field>

                                <div className="redeem__preview">
                                    <small>You will get</small>
                                    <strong>{preview} EGP</strong>
                                </div>

                                <button type="submit" className="btn btn--maroon redeem__btn" disabled={!valid}>
                                    Redeem
                                </button>
                            </form>

                            <button type="button" className="redeem__all" disabled={points.available === 0}
                                onClick={() => { setAmount(String(points.available)); setRedeemError(null); setRedeemOk(null); }}>
                                Use all {points.available} points
                            </button>

                            {redeemError && <p className="auth__error" role="alert">{redeemError}</p>}
                            {redeemOk && <p className="auth__notice" role="status">{redeemOk}</p>}
                        </section>

                        <section className="card">
                            <h2 className="acct-card__title">Payment history</h2>

                            {payments.length === 0 ? (
                                <div className="acct-empty">
                                    <p>No payments yet.</p>
                                    <Link to="/booking" className="btn btn--maroon">Book a session</Link>
                                </div>
                            ) : (
                                <ul className="acct-list">
                                    {payments.map((b) => {
                                        const cancelled = getBookingState(b) === 'cancelled';
                                        return (
                                            <li key={b.id} className={`acct-row ${cancelled ? 'acct-row--cancelled' : ''}`}>
                                                <span className="acct-row__icon"><Receipt size={18} strokeWidth={1.8} /></span>
                                                <div className="acct-row__body">
                                                    <strong>{b.title}</strong>
                                                    <small>{formatDay(b.startsAt)} · {b.paymentMethod ?? 'Payment'}</small>
                                                </div>
                                                <div className="acct-row__end">
                                                    <b>{b.price.toFixed(2)} EGP</b>
                                                    {cancelled && <small>Cancelled</small>}
                                                </div>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </section>
                    </>
                )}
            </main>

            <Footer />
        </div>
    );
}