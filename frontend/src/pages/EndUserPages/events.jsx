import { useEffect, useMemo, useState } from 'react';
import {
    CalendarCheck, CalendarDays, Clock, MapPin, Users, UserCheck, Trophy, CheckCircle2, XCircle, ArrowLeft,
} from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import PaymentModal from '../../components/PaymentModal';
import { useAsync } from '../../hooks/useAsync';
import { getCurrentUser } from '../../api/users';
import { getEvents, registerForEvent, unregisterFromEvent } from '../../api/events';
import { typeOf, endOf, isExpired, campusOf } from '../../utils/eventHelper';
import '../../styles/history.css';
import '../../styles/coach.css';
import '../../styles/payment.css';
import '../../styles/programs.css';
import { notify } from '../../utils/notify';

const CAMPUSES = [
    { key: 'GIU', label: 'GIU' },
    { key: 'GUC', label: 'GUC' },
    { key: 'BERLIN', label: 'GIU Berlin' },
];

const TYPES = [
    { key: 'EVENT', label: 'Events', empty: 'No upcoming events on this campus right now.' },
    { key: 'TOURNAMENT', label: 'Tournaments', empty: 'No upcoming tournaments on this campus right now.' },
];

// Berlin and Ulm are in Germany, so their prices are shown in euros
const currencyOf = (...where) => (/berlin|ulm/i.test(where.filter(Boolean).join(' ')) ? 'EUR' : 'EGP');

/* ----- the price the admin set for the logged-in user's role -----
   The admin form has one price per kind of user (student, staff, external user).
   Only the price that belongs to the current user is shown. */
const PRICE_KEYS = {
    STUDENT: ['studentPrice', 'priceStudent', 'priceStudents', 'priceForStudents', 'studentFee', 'student'],
    STAFF: ['staffPrice', 'priceStaff', 'priceForStaff', 'staffFee', 'staff'],
    EXTERNAL_GUEST: ['externalPrice', 'priceExternal', 'externalUserPrice', 'priceForExternal', 'externalFee', 'external'],
};

const firstNumber = (ev, keys) => {
    for (const k of keys) {
        const v = ev?.[k] ?? ev?.prices?.[k] ?? ev?.pricing?.[k];
        if (v != null && v !== '' && Number.isFinite(Number(v))) return Number(v);
    }
    return null;
};

const feeOf = (ev, role) => {
    const group = role === 'COACH' ? 'STAFF' : role;          // coaches pay the staff price
    const own = PRICE_KEYS[group] ? firstNumber(ev, PRICE_KEYS[group]) : null;
    if (own != null) return own;
    if (group === 'STAFF') {                                   // staff without their own price follow students
        const student = firstNumber(ev, PRICE_KEYS.STUDENT);
        if (student != null) return student;
    }
    return Number(ev?.entryFee) || 0;
};

// "18:30" or "6:30 PM" -> { h, m }
const timeOf = (t, fallbackHour) => {
    const m = /(\d{1,2}):(\d{2})\s*([ap]m)?/i.exec(String(t || ''));
    if (!m) return { h: fallbackHour, m: 0 };
    let h = Number(m[1]);
    const ap = m[3]?.toLowerCase();
    if (ap === 'pm' && h < 12) h += 12;
    if (ap === 'am' && h === 12) h = 0;
    return { h, m: Number(m[2]) };
};

// once an event has started, the registration can no longer be cancelled
const eventStarted = (ev) => {
    const d = new Date(ev.date);
    const t = timeOf(ev.startTime, 0);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), t.h, t.m).getTime() <= Date.now();
};

const fmtDate = (d) =>
    new Date(d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });

export default function Events() {
    const { data: user, loading: userLoading, error: userError, reload: reloadUser } = useAsync(getCurrentUser, null);
    const { data: events, setData: setEvents, loading, error, reload } = useAsync(getEvents, []);

    const [campusFilter, setCampusFilter] = useState('GIU');
    const [typeFilter, setTypeFilter] = useState('EVENT');
    const [selectedId, setSelectedId] = useState(null);      // the opened event (details view)
    const [busyId, setBusyId] = useState(null);
    const [notice, setNotice] = useState(null);
    const [actionError, setActionError] = useState(null);
    const [payingEvent, setPayingEvent] = useState(null);   // the paid event waiting for payment

    // expired events and tournaments are never shown
    const active = useMemo(() => events.filter((ev) => !isExpired(ev)), [events]);
    const inCampus = useMemo(() => active.filter((ev) => campusOf(ev) === campusFilter), [active, campusFilter]);
    const filtered = useMemo(
        () => inCampus.filter((ev) => typeOf(ev) === typeFilter).sort((a, b) => endOf(a) - endOf(b)),
        [inCampus, typeFilter]
    );
    const selected = selectedId == null ? null : events.find((ev) => ev.id === selectedId) ?? null;
    const role = user?.role;

    // the success message disappears after 4 seconds
    useEffect(() => {
        if (!notice) return undefined;
        const id = setTimeout(() => setNotice(null), 4000);
        return () => clearTimeout(id);
    }, [notice]);

    const open = (ev) => {
        setNotice(null);
        setActionError(null);
        setSelectedId(ev.id);
        window.scrollTo({ top: 0 });
    };
    const back = () => {
        setNotice(null);
        setActionError(null);
        setSelectedId(null);
    };

    // after a successful registration (free or paid)
    const applyRegistered = (ev, res) => {
        setNotice(res?.message || `Registered for ${ev.title}!`);
        notify({
            kind: 'info',
            title: typeOf(ev) === 'TOURNAMENT' ? 'Registered for a tournament' : 'Registered for an event',
            text: `You are registered for ${ev.title}.`,
            to: '/events',
        });
        setEvents((prev) =>
            prev.map((x) =>
                x.id === ev.id
                    ? { ...x, isRegistered: true, registeredCount: (x.registeredCount || 0) + 1 }
                    : x
            )
        );
        reloadUser();
    };

    // free events: register straight away
    const handleRegister = async (ev) => {
        setBusyId(ev.id);
        try {
            const res = await registerForEvent(ev.id);
            applyRegistered(ev, res);
        } catch (err) {
            setActionError(err.message);
        } finally {
            setBusyId(null);
        }
    };

    // paid events: open the payment popup first
    const onRegisterClick = (ev) => {
        setNotice(null);
        setActionError(null);
        if (feeOf(ev, role) > 0) setPayingEvent(ev);
        else handleRegister(ev);
    };

    // payment popup -> register with the chosen method (Wallet, Visa Card, Mobile Wallet, or Cash)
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
        let res;
        try {
            if (window.TripleG1D_API?.registerEvent) {
                res = await window.TripleG1D_API.registerEvent(payingEvent.id, paymentMethod, discountCode, { mobileWalletPhone: phone });
            } else {
                res = await registerForEvent(payingEvent.id, paymentMethod, discountCode);
            }
        } catch (err) {
            notify({ kind: 'danger', title: 'Payment declined', text: `Your payment for ${payingEvent.title} was declined. ${err.message ?? ''}`.trim() });
            throw err;
        }
        notify({ kind: 'info', title: 'Payment successful', text: `Your payment for ${payingEvent.title} went through.`, to: '/wallet' });
        applyRegistered(payingEvent, res);
        setPayingEvent(null);
    };

    const handleUnregister = async (ev) => {
        setNotice(null);
        setActionError(null);
        if (eventStarted(ev)) return setActionError('This event has already started, so the registration cannot be cancelled.');
        setBusyId(ev.id);
        try {
            const res = await unregisterFromEvent(ev.id);
            setNotice(res?.message || `Cancelled registration for ${ev.title}.`);
            notify({ kind: 'warn', title: 'Registration cancelled', text: `Your registration for ${ev.title} was cancelled.`, to: '/events' });
            setEvents((prev) =>
                prev.map((x) =>
                    x.id === ev.id
                        ? { ...x, isRegistered: false, registeredCount: Math.max(0, (x.registeredCount || 1) - 1) }
                        : x
                )
            );
            reloadUser();
        } catch (err) {
            setActionError(err.message);
        } finally {
            setBusyId(null);
        }
    };

    const failed = userError || error;
    const retry = () => { reloadUser(); reload(); };
    const typeInfo = TYPES.find((t) => t.key === typeFilter);

    const notices = (
        <>
            {notice && (
                <p className="auth__notice" role="status" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <CheckCircle2 size={18} /> {notice}
                </p>
            )}
            {actionError && <p className="auth__error" role="alert">{actionError}</p>}
        </>
    );

    /* ------------------------------------------------------------------ */
    /* details view: everything about one event, with the price of this user */
    /* ------------------------------------------------------------------ */
    const detailsView = () => {
        const ev = selected;
        const fee = feeOf(ev, role);
        const currency = currencyOf(campusOf(ev), ev.campus);
        const full = (ev.registeredCount || 0) >= ev.capacity;
        const left = Math.max(0, Number(ev.capacity || 0) - Number(ev.registeredCount || 0));

        return (
            <main className="container pd__main">
                <button type="button" className="bk-crumb" style={{ alignSelf: 'flex-start', marginBottom: 0 }} onClick={back}>
                    <ArrowLeft size={16} strokeWidth={2} /> Back to {typeInfo.label.toLowerCase()}
                </button>

                <div className="pd__banner" style={ev.image ? { backgroundImage: `url(${ev.image})` } : undefined}>
                    <span className="chip"><i className="chip__dot" />{ev.categoryLabel}</span>
                </div>

                <div className="pd__grid">
                    <section className="pd__card">
                        <h1 className="pd__title">{ev.title}</h1>
                        {ev.description && <p className="pd__desc">{ev.description}</p>}

                        <ul className="pd__meta">
                            <li><CalendarDays size={18} /> <span><small>Date</small>{fmtDate(ev.date)}</span></li>
                            <li><Clock size={18} /> <span><small>Time</small>{ev.startTime} – {ev.endTime}</span></li>
                            <li><MapPin size={18} /> <span><small>Location</small>{ev.campus} · {ev.venue}</span></li>
                            {ev.organizer && (
                                <li><UserCheck size={18} /> <span><small>Organizer</small>{ev.organizer}</span></li>
                            )}
                            {ev.prizePool && (
                                <li><Trophy size={18} /> <span><small>Prize</small>{ev.prizePool}</span></li>
                            )}
                        </ul>
                    </section>

                    <aside className="pd__card pd__side">
                        <div>
                            <p className="pd__label">Entry fee</p>
                            <p className="pd__price">{fee > 0 ? `${currency} ${fee.toFixed(2)}` : 'Free Entry'}</p>
                        </div>

                        <p className="pd__spots">
                            <Users size={17} /> {left} {left === 1 ? 'spot' : 'spots'} left
                            <small>{ev.registeredCount ?? 0}/{ev.capacity} registered</small>
                        </p>

                        {notices}

                        {ev.isRegistered ? (
                            eventStarted(ev) ? (
                                <p className="pd__spots"><CheckCircle2 size={17} /> You are registered</p>
                            ) : (
                                <button
                                    type="button"
                                    className="btn btn--danger pd__btn"
                                    disabled={busyId === ev.id}
                                    onClick={() => handleUnregister(ev)}
                                >
                                    <XCircle size={16} /> {busyId === ev.id ? 'Cancelling…' : 'Cancel Entry'}
                                </button>
                            )
                        ) : (
                            <button
                                type="button"
                                className="btn btn--maroon pd__btn"
                                disabled={busyId === ev.id || full}
                                onClick={() => onRegisterClick(ev)}
                            >
                                {busyId === ev.id ? 'Registering…' : full ? 'Event Full' : fee > 0 ? 'Pay & Register' : 'Register Now'}
                            </button>
                        )}
                    </aside>
                </div>
            </main>
        );
    };

    /* ------------------------------------------------------------------ */
    /* list view: short wide cards, no description */
    /* ------------------------------------------------------------------ */
    const listView = () => (
        <main className="container history__main">
            <div className="history__top">
                <div>
                    <p className="history__eyebrow">
                        <CalendarCheck size={16} strokeWidth={1.8} /> Collegiate Championships • Tournaments &amp; Showcases
                    </p>
                    <h1 className="history__title">Campus Events</h1>
                </div>
                {!loading && !error && (
                    <span className="total-pill"><i /> {filtered.length} Upcoming {typeInfo.label}</span>
                )}
            </div>

            {userLoading || loading || failed ? (
                <PageStatus loading={userLoading || loading} error={failed} onRetry={retry} />
            ) : (
                <>
                    {/* 1) choose the campus */}
                    <div className="tabs" role="tablist" aria-label="Choose campus">
                        {CAMPUSES.map((c) => {
                            const on = campusFilter === c.key;
                            return (
                                <button
                                    key={c.key}
                                    type="button"
                                    role="tab"
                                    aria-selected={on}
                                    className={`tab ${on ? 'tab--active' : ''}`}
                                    onClick={() => setCampusFilter(c.key)}
                                >
                                    {on && <span className="tab__dot" />}
                                    {c.label}
                                </button>
                            );
                        })}
                    </div>

                    {/* 2) then choose events or tournaments of that campus */}
                    <div className="tabs" role="tablist" aria-label="Choose events or tournaments">
                        {TYPES.map((t) => {
                            const on = typeFilter === t.key;
                            const count = inCampus.filter((ev) => typeOf(ev) === t.key).length;
                            return (
                                <button
                                    key={t.key}
                                    type="button"
                                    role="tab"
                                    aria-selected={on}
                                    className={`tab ${on ? 'tab--active' : ''}`}
                                    onClick={() => setTypeFilter(t.key)}
                                >
                                    {on && <span className="tab__dot" />}
                                    {t.label}
                                    <span className="tab__count">{count}</span>
                                </button>
                            );
                        })}
                    </div>

                    {notices}

                    {filtered.length === 0 ? (
                        <div className="history__empty">{typeInfo.empty}</div>
                    ) : (
                        <div className="hrow-list">
                            {filtered.map((ev) => {
                                const full = (ev.registeredCount || 0) >= ev.capacity;
                                return (
                                    <article key={ev.id} className="card hrow">
                                        <div className="hrow__img" style={{ backgroundImage: `url(${ev.image})` }} />
                                        <div className="hrow__body">
                                            <h3>{ev.title}</h3>
                                            <span className="hrow__cat">{ev.categoryLabel}</span>
                                            <ul className="program-card__meta">
                                                <li><CalendarDays size={15} /> {fmtDate(ev.date)}</li>
                                                <li><Clock size={15} /> {ev.startTime} – {ev.endTime}</li>
                                                <li><Users size={15} /> {ev.registeredCount ?? 0}/{ev.capacity} registered</li>
                                            </ul>
                                        </div>
                                        <div className="hrow__end" style={{ display: 'grid', justifyItems: 'center', gap: '0.35rem' }}>
                                            <button type="button" className="btn btn--maroon" onClick={() => open(ev)}>
                                                {ev.isRegistered ? 'View Details' : full ? 'Event Full' : 'Register Now'}
                                            </button>
                                            {ev.isRegistered && (
                                                <small style={{ color: 'var(--ok, #1f7a4d)', fontSize: '0.75rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                                                    <CheckCircle2 size={13} /> Enrolled
                                                </small>
                                            )}
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    )}
                </>
            )}
        </main>
    );

    return (
        <div className={selected ? 'pd' : 'history'}>
            <Header user={user} />

            {selected ? detailsView() : listView()}

            <Footer />

            <PaymentModal
                open={Boolean(payingEvent)}
                amount={payingEvent ? feeOf(payingEvent, role) : 0}
                currency={payingEvent ? currencyOf(campusOf(payingEvent), payingEvent.campus) : 'EGP'}
                walletBalance={Number(user?.universityCredit ?? 0)}
                defaultMethod={user?.role === 'EXTERNAL_GUEST' ? 'card' : 'wallet'}
                discountCode={user?.discountCode ?? ''}
                checkoutType={payingEvent ? typeOf(payingEvent) : 'EVENT'}
                onClose={() => setPayingEvent(null)}
                onPay={handlePay}
            />
        </div>
    );
}