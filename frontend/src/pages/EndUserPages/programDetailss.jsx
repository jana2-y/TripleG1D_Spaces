import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Clock, MapPin, Users, UserCheck, CheckCircle2 } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import PaymentModal from '../../components/PaymentModal';
import { useAsync } from '../../hooks/useAsync';
import { getCurrentUser } from '../../api/users';
import { getAllPrograms, enrollInProgram } from '../../api/programs';
import { fmtDate, whereOf, money, isCompleted } from '../../utils/programs';
import '../../styles/history.css';
import '../../styles/payment.css';
import '../../styles/programs.css';

// Berlin and Ulm are in Germany, so their prices are shown in euros
const currencyOf = (...where) => (/berlin|ulm/i.test(where.filter(Boolean).join(' ')) ? 'EUR' : 'EGP');

export default function ProgramDetailss() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { data: user, loading: userLoading, error: userError, reload: reloadUser } = useAsync(getCurrentUser, null);
    const { data: programs, loading, error, reload } = useAsync(getAllPrograms, []);

    const [paying, setPaying] = useState(false);
    const [enrollError, setEnrollError] = useState(null);
    const [enrolling, setEnrolling] = useState(false);

    const p = programs.find((x) => String(x.id) === String(id));
    const failed = userError || error;
    const retry = () => { reloadUser(); reload(); };

    // free program: enroll straight away, no payment popup
    const enrollFree = async () => {
        setEnrollError(null);
        setEnrolling(true);
        try {
            await enrollInProgram(p.id);
            reloadUser();
            navigate('/my-programs');
        } catch (err) {
            setEnrollError(err.message);
        } finally {
            setEnrolling(false);
        }
    };

    // payment popup -> enroll with the chosen method (Wallet, Visa Card, Mobile Wallet, or Cash)
    const handlePay = async ({ method, paymentMethod: mappedMethod, mobileWalletPhone, details, discountCode }) => {
        const paymentMethod =
            mappedMethod ||
            (method === 'cash'
                ? 'CASH'
                : method === 'card'
                    ? 'CARD'
                    : method === 'mobile_wallet'
                        ? 'MOBILE_WALLET'
                        : 'UNIVERSITY_CREDIT');
        const phone = mobileWalletPhone || details?.mobileWalletPhone || details?.phone || null;
        try {
            if (window.TripleG1D_API?.enrollProgram) {
                await window.TripleG1D_API.enrollProgram(p.id, paymentMethod, discountCode, { mobileWalletPhone: phone });
            } else {
                await enrollInProgram(p.id, paymentMethod, discountCode);
            }
        } catch (err) {
            setEnrollError(err.message);
            throw err;
        }
        reloadUser();
        setPaying(false);
        navigate('/my-programs');
    };

    if (userLoading || loading || failed || !p) {
        return (
            <div className="history">
                <Header user={user} />
                <main className="container history__main">
                    <PageStatus
                        loading={userLoading || loading}
                        error={failed || (!loading && !p ? { message: 'This program was not found.' } : null)}
                        onRetry={retry}
                    />
                </main>
                <Footer />
            </div>
        );
    }

    const full = (p.enrolledCount || 0) >= p.capacity;
    const done = isCompleted(p);

    const left = Math.max(0, Number(p.capacity || 0) - Number(p.enrolledCount || 0));
    const currency = currencyOf(p.campus, p.university, whereOf(p));   // Berlin / Ulm programs are priced in EUR

    return (
        <div className="pd">
            <Header user={user} />

            <main className="container pd__main">
                <Link to="/training" className="bk-crumb" style={{ alignSelf: 'flex-start', marginBottom: 0 }}>
                    <ArrowLeft size={16} strokeWidth={2} /> Back to programs
                </Link>

                {/* wide picture on top, so the page stays balanced with any image */}
                <div className="pd__banner" style={p.image ? { backgroundImage: `url(${p.image})` } : undefined}>
                    <span className="chip"><i className="chip__dot" />{p.categoryLabel}</span>
                </div>

                <div className="pd__grid">
                    <section className="pd__card">
                        <h1 className="pd__title">{p.title}</h1>
                        {p.description && <p className="pd__desc">{p.description}</p>}

                        <ul className="pd__meta">
                            <li><UserCheck size={18} /> <span><small>Coach</small>{p.coachName || 'Campus Coach'}</span></li>
                            <li><CalendarDays size={18} /> <span><small>Dates</small>{fmtDate(p.startDate)} – {fmtDate(p.endDate)}</span></li>
                            <li><Clock size={18} /> <span><small>Schedule</small>{(p.days || []).join(', ')} · {p.startTime} – {p.endTime}</span></li>
                            <li><MapPin size={18} /> <span><small>Location</small>{whereOf(p)}</span></li>
                        </ul>
                    </section>

                    <aside className="pd__card pd__side">
                        <div>
                            <p className="pd__label">Program fee</p>
                            <p className="pd__price">{currency === 'EUR' ? `EUR ${Number(p.cost || 0).toFixed(2)}` : money(p.cost)}</p>
                        </div>

                        <p className="pd__spots">
                            <Users size={17} /> {p.sessions} sessions · {left} {left === 1 ? 'spot' : 'spots'} left
                            <small>{p.enrolledCount ?? 0}/{p.capacity} enrolled</small>
                        </p>

                        {enrollError && <p className="inline-error" role="alert">{enrollError}</p>}

                        {p.isEnrolled ? (
                            <Link to="/my-programs" className="btn btn--sand pd__btn">
                                <CheckCircle2 size={18} /> Enrolled
                            </Link>
                        ) : (
                            <button
                                type="button"
                                className="btn btn--maroon pd__btn"
                                disabled={full || done || enrolling}
                                onClick={() => (Number(p.cost) > 0 ? (setEnrollError(null), setPaying(true)) : enrollFree())}
                            >
                                {done ? 'Program ended' : full ? 'Full' : enrolling ? 'Enrolling…' : Number(p.cost) > 0 ? 'Enroll' : 'Enroll for free'}
                            </button>
                        )}
                    </aside>
                </div>
            </main>

            <Footer />

            <PaymentModal
                open={paying}
                amount={Number(p.cost || 0)}
                currency={currency}
                walletBalance={Number(user?.universityCredit ?? 0)}
                defaultMethod={user?.role === 'EXTERNAL_GUEST' ? 'card' : 'wallet'}
                discountCode={user?.discountCode ?? ''}
                checkoutType="PROGRAM"
                onClose={() => setPaying(false)}
                onPay={handlePay}
            />
        </div>
    );
}