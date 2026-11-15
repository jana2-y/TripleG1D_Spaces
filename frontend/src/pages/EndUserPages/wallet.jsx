import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Wallet as WalletIcon, Receipt, Info } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';

import { useAsync } from '../../hooks/useAsync';
import { getCurrentUser } from '../../api/users';
import { getBookings } from '../../api/bookings';
import { getBookingState } from '../../utils/bookingState';
import { realBookings, summarize, formatDay } from '../../utils/accountState';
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

    const isGuest = user?.role === 'EXTERNAL_GUEST';
    const failed = userError || error;
    const retry = () => { reloadUser(); reload(); };

    return (
        <div className="acct">
            <Header user={user} />

            <main className="container acct__main">
                <div>
                    <h1 className="acct__title">Wallet</h1>
                    <p className="acct__sub">Your university credit and every payment made through TripleG1D.</p>
                </div>

                {userLoading || loading || failed ? (
                    <PageStatus loading={userLoading || loading} error={failed} onRetry={retry} />
                ) : (
                    <>
                        <section className="wallet-balance">
                            <span className="wallet-balance__icon"><WalletIcon size={26} strokeWidth={1.8} /></span>
                            <div>
                                <p className="wallet-balance__label">{isGuest ? 'Payment method' : 'University credit'}</p>
                                <p className="wallet-balance__value">
                                    {isGuest ? 'Card online' : `${Number(user.universityCredit).toFixed(2)} EGP`}
                                </p>
                            </div>
                            <div className="wallet-balance__side">
                                <span>Total spent</span>
                                <b>{stats.spent.toFixed(2)} EGP</b>
                            </div>
                        </section>

                        <p className="acct-note">
                            <Info size={16} strokeWidth={1.8} />
                            {isGuest
                                ? 'External guests pay by card (Paymob or Stripe) at checkout, so there is no credit balance.'
                                : 'Students and staff pay with university credit. Credit is issued by the university, so it cannot be topped up here.'}
                        </p>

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