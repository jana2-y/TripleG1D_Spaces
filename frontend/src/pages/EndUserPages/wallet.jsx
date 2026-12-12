import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Wallet as WalletIcon, Receipt, Gift, CreditCard, PlusCircle, CheckCircle2 } from 'lucide-react';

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
import '../../styles/coach.css';
import { notify } from '../../utils/notify';

const QUICK_TOPUP_AMOUNTS = [100, 250, 500, 1000];

const digitsOnly = (v) => String(v || '').replace(/\D/g, '');
const formatCardNumber = (v) => digitsOnly(v).slice(0, 16).replace(/(.{4})/g, '$1 ').trim();
const formatExpiryDate = (v) => {
    const d = digitsOnly(v).slice(0, 4);
    return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
};
const isValidFutureExpiry = (v) => {
    const m = /^(\d{2})\/(\d{2})$/.exec(String(v || '').trim());
    if (!m) return false;
    const month = Number(m[1]);
    const year = 2000 + Number(m[2]);
    if (month < 1 || month > 12) return false;
    const now = new Date();
    return year > now.getFullYear() || (year === now.getFullYear() && month >= now.getMonth() + 1);
};

const fetchWalletTopUps = async () => {
    if (typeof window.TripleG1D_API?.getWalletTransactions === 'function') {
        const res = await window.TripleG1D_API.getWalletTransactions();
        return Array.isArray(res) ? res : (res?.data ?? []);
    }
    return [];
};

export default function Wallet() {
    const { data: user, setData: setUser, loading: userLoading, error: userError, reload: reloadUser } = useAsync(getCurrentUser, null);
    const currency = user?.campus === 'BERLIN' ? 'EUR' : 'EGP';      // GIU Berlin users see everything in euros
    const { data: bookings, loading, error, reload } = useAsync(getBookings, []);
    const { data: topUpList, setData: setTopUpList, reload: reloadTopUps } = useAsync(fetchWalletTopUps, []);

    const payments = useMemo(() => {
        const bookingPayments = realBookings(bookings).filter((b) => b.price != null);
        const topUpPayments = (topUpList || []).map((t) => ({
            id: t.id || `topup-${t.rawId || t.createdAt}`,
            title: t.title || t.description || 'Visa Top-Up',
            startsAt: t.startsAt || t.createdAt || new Date().toISOString(),
            price: Number(t.amount ?? t.price ?? 0),
            paymentMethod: t.paymentMethod || 'Visa Card',
            isTopUp: true,
        }));
        return [...topUpPayments, ...bookingPayments].sort(
            (a, b) => new Date(b.startsAt) - new Date(a.startsAt)
        );
    }, [bookings, topUpList]);

    const stats = useMemo(() => summarize(bookings), [bookings]);

    // same points as the rewards page
    const earned = useMemo(() => rewardStatus(stats.finished, user?.bonusPoints).points, [stats.finished, user?.bonusPoints]);
    const points = usePoints(user, earned);

    const [amount, setAmount] = useState('');
    const [redeemError, setRedeemError] = useState(null);
    const [redeemOk, setRedeemOk] = useState(null);   // { text, at }

    // Visa Card Top-Up state
    const [topUpAmount, setTopUpAmount] = useState('250');
    const [cardHolderName, setCardHolderName] = useState('');
    const [cardNumber, setCardNumber] = useState('');
    const [expiry, setExpiry] = useState('');
    const [cvv, setCvv] = useState('');
    const [topUpBusy, setTopUpBusy] = useState(false);
    const [topUpError, setTopUpError] = useState(null);
    const [topUpNotice, setTopUpNotice] = useState(null);

    // the success message disappears after 3 seconds
    useEffect(() => {
        if (!redeemOk) return;
        const id = setTimeout(() => setRedeemOk(null), 3000);
        return () => clearTimeout(id);
    }, [redeemOk]);

    useEffect(() => {
        if (!topUpNotice) return;
        const id = setTimeout(() => setTopUpNotice(null), 4000);
        return () => clearTimeout(id);
    }, [topUpNotice]);

    const baseCredit = Number(user?.universityCredit || 0);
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
            setRedeemOk({ text: `${entered} points redeemed. ${currency} ${egp.toFixed(2)} was added to your balance.`, at: Date.now() });
            notify({ kind: 'info', title: 'Points added to your wallet', text: `${entered} points were redeemed for ${currency} ${egp.toFixed(2)}.`, to: '/wallet' });
            setAmount('');
        } catch (err) {
            setRedeemError(err.message);
        }
    };

    const handleVisaTopUp = async (e) => {
        e.preventDefault();
        setTopUpError(null);
        setTopUpNotice(null);

        const numTopUp = Number(topUpAmount);
        if (!Number.isFinite(numTopUp) || numTopUp < 10 || numTopUp > 50000) {
            return setTopUpError(`Enter a top-up amount between 10 and 50,000 ${currency}.`);
        }
        if (cardHolderName.trim().length < 3) {
            return setTopUpError('Enter the cardholder name (at least 3 characters).');
        }
        if (digitsOnly(cardNumber).length !== 16) {
            return setTopUpError('Visa card number must be 16 digits.');
        }
        if (!isValidFutureExpiry(expiry)) {
            return setTopUpError('Enter a valid future expiry date in MM/YY format.');
        }
        if (digitsOnly(cvv).length !== 3) {
            return setTopUpError('Enter a 3-digit CVV.');
        }

        setTopUpBusy(true);
        try {
            const res = await window.TripleG1D_API.topUpWallet({
                amount: numTopUp,
                cardHolderName: cardHolderName.trim(),
                cardNumber: digitsOnly(cardNumber),
                expiry: expiry.trim(),
                cvv: digitsOnly(cvv),
            });

            const updatedCredit = Number(res?.universityCredit ?? res?.user?.universityCredit ?? (baseCredit + numTopUp));
            if (user) {
                setUser({
                    ...user,
                    universityCredit: updatedCredit,
                });
            }

            if (res?.transaction) {
                setTopUpList((prev) => [res.transaction, ...(prev || [])]);
            } else {
                reloadTopUps();
            }

            setTopUpNotice(res?.message || `Added ${currency} ${numTopUp.toFixed(2)} to your wallet via Visa Card!`);
            setCardNumber('');
            setExpiry('');
            setCvv('');
            reloadUser();
            notify({ kind: 'info', title: 'Wallet topped up', text: `${currency} ${numTopUp.toFixed(2)} was added to your wallet with your Visa card.`, to: '/wallet' });
        } catch (err) {
            setTopUpError(err.message || 'Could not complete wallet top-up.');
            notify({ kind: 'danger', title: 'Payment declined', text: `Your wallet top-up of ${currency} ${numTopUp.toFixed(2)} was declined.` });
        } finally {
            setTopUpBusy(false);
        }
    };

    const failed = userError || error;
    const retry = () => { reloadUser(); reload(); reloadTopUps(); };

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
                                    <p className="wallet-tile__value">{currency} {balance.toFixed(2)}</p>
                                    <small className="wallet-tile__sub">Total spent: {currency} {stats.spent.toFixed(2)}</small>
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

                        {/* ----- Add Money via Visa Card ----- */}
                        <section className="card">
                            <h2 className="acct-card__title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <CreditCard size={19} strokeWidth={1.8} /> Add Money via Visa Card
                            </h2>

                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.9rem' }}>
                                {QUICK_TOPUP_AMOUNTS.map((preset) => {
                                    const active = Number(topUpAmount) === preset;
                                    return (
                                        <button
                                            key={preset}
                                            type="button"
                                            className={`btn ${active ? 'btn--maroon' : 'btn--sand'}`}
                                            style={{ padding: '0.4rem 0.85rem', fontSize: '0.82rem' }}
                                            onClick={() => {
                                                setTopUpAmount(String(preset));
                                                setTopUpError(null);
                                            }}
                                        >
                                            + {currency} {preset}
                                        </button>
                                    );
                                })}
                            </div>

                            <form onSubmit={handleVisaTopUp} style={{ display: 'grid', gap: '0.85rem' }}>
                                <div className="coach-grid">
                                    <Field label={`Amount to add (${currency})`} htmlFor="topup-amount">
                                        <TextInput
                                            id="topup-amount"
                                            type="number"
                                            min="10"
                                            max="50000"
                                            step="1"
                                            required
                                            placeholder="e.g. 250"
                                            value={topUpAmount}
                                            onChange={(e) => {
                                                setTopUpAmount(e.target.value);
                                                setTopUpError(null);
                                            }}
                                        />
                                    </Field>

                                    <Field label="Cardholder name" htmlFor="topup-holder">
                                        <TextInput
                                            id="topup-holder"
                                            autoComplete="cc-name"
                                            required
                                            placeholder="Name on Visa card"
                                            value={cardHolderName}
                                            onChange={(e) => {
                                                setCardHolderName(e.target.value);
                                                setTopUpError(null);
                                            }}
                                        />
                                    </Field>

                                    <Field label="Visa card number (16 digits)" htmlFor="topup-number">
                                        <TextInput
                                            id="topup-number"
                                            inputMode="numeric"
                                            autoComplete="cc-number"
                                            required
                                            placeholder="0000 0000 0000 0000"
                                            value={cardNumber}
                                            onChange={(e) => {
                                                setCardNumber(formatCardNumber(e.target.value));
                                                setTopUpError(null);
                                            }}
                                        />
                                    </Field>

                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                        <Field label="Expiry (MM/YY)" htmlFor="topup-exp">
                                            <TextInput
                                                id="topup-exp"
                                                inputMode="numeric"
                                                autoComplete="cc-exp"
                                                required
                                                placeholder="MM/YY"
                                                value={expiry}
                                                onChange={(e) => {
                                                    setExpiry(formatExpiryDate(e.target.value));
                                                    setTopUpError(null);
                                                }}
                                            />
                                        </Field>

                                        <Field label="CVV (3 digits)" htmlFor="topup-cvv">
                                            <TextInput
                                                id="topup-cvv"
                                                type="password"
                                                inputMode="numeric"
                                                autoComplete="cc-csc"
                                                required
                                                placeholder="•••"
                                                maxLength={3}
                                                value={cvv}
                                                onChange={(e) => {
                                                    setCvv(digitsOnly(e.target.value).slice(0, 3));
                                                    setTopUpError(null);
                                                }}
                                            />
                                        </Field>
                                    </div>
                                </div>

                                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                                    <button type="submit" className="btn btn--maroon" disabled={topUpBusy}>
                                        <PlusCircle size={16} />
                                        {topUpBusy ? 'Processing Visa Top-Up…' : `Add ${currency} ${Number(topUpAmount || 0).toFixed(2)} to Wallet`}
                                    </button>
                                </div>
                            </form>

                            {topUpError && <p className="auth__error" role="alert">{topUpError}</p>}
                            {topUpNotice && (
                                <p className="auth__notice" role="status" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                                    <CheckCircle2 size={18} /> {topUpNotice}
                                </p>
                            )}
                        </section>

                        {/* ----- redeem points ----- */}
                        <section className="card">
                            <h2 className="acct-card__title">Redeem points</h2>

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
                                    <strong>{currency} {preview}</strong>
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
                            {redeemOk && <p className="auth__notice" role="status">{redeemOk.text}</p>}
                        </section>

                        <section className="card">
                            <h2 className="acct-card__title">Payment history</h2>

                            {payments.length === 0 ? (
                                <div className="acct-empty">
                                    <p>No payments yet.</p>
                                    <Link to="/booking" className="btn btn--maroon">Book a session</Link>
                                </div>
                            ) : (
                                <ul className="acct-list" style={{ maxHeight: '24rem', overflowY: 'auto' }}>
                                    {payments.map((b) => {
                                        const isTopUp = Boolean(b.isTopUp);
                                        const cancelled = !isTopUp && getBookingState(b) === 'cancelled';
                                        return (
                                            <li key={b.id} className={`acct-row ${cancelled ? 'acct-row--cancelled' : ''}`}>
                                                <span className="acct-row__icon">
                                                    {isTopUp ? <CreditCard size={18} strokeWidth={1.8} /> : <Receipt size={18} strokeWidth={1.8} />}
                                                </span>
                                                <div className="acct-row__body">
                                                    <strong>{b.title}</strong>
                                                    <small>{formatDay(b.startsAt)} · {b.paymentMethod ?? 'Payment'}</small>
                                                </div>
                                                <div className="acct-row__end">
                                                    <b>{isTopUp ? '+' : ''}{currency} {Number(b.price || 0).toFixed(2)}</b>
                                                    {isTopUp ? <small>Wallet Top-Up</small> : cancelled && <small>Cancelled</small>}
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