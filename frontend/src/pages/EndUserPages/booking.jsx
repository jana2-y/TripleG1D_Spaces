import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, ArrowLeft, ChevronDown, ChevronRight, Info, Layers, MapPin, Image as ImageIcon } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import DateTimeField from '../../components/Datetimefield';
import DateTimePickerModal from '../../components/Datetimepickermodal';
import PaymentModal from '../../components/PaymentModal';
import GuidelinesCard from '../../components/Guidelinescard';
import PageStatus from '../../components/PageStatus';

import { useAsync } from '../../hooks/useAsync';
import { getCurrentUser } from '../../api/users';
import { getFacilities, priceFor } from '../../api/facilities';
import { getBookings } from '../../api/bookings';
import { toFacility } from '../../api/adapters';
import {
    CAMPUSES, CATEGORY, CAMPUS_CATEGORIES, categoryOf, buildingsOf, floorsOf,
} from '../../utils/campusCategories';
import '../../styles/Booking.css';
import '../../styles/payment.css';
import '../../styles/bookingHub.css';
import { notify } from '../../utils/notify';

// the ULM Research Center is not bookable from this page
const BOOKING_CAMPUSES = CAMPUSES.filter((c) => !/ulm/i.test(`${c.value} ${c.label}`));

// compares a facility's building / floor with the one chosen (same values as the admin's "Add facility" form)
const sameValue = (a, b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();

// A small rounded dropdown (used for building and floor). It looks like the campus buttons:
// once something is chosen the button turns dark, and the list opens as a clean card.
function PillDropdown({ label, value, options, onChange }) {
    const [open, setOpen] = useState(false);
    const [hover, setHover] = useState(null);
    const ref = useRef(null);

    useEffect(() => {
        if (!open) return undefined;
        const onDown = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
        const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
        document.addEventListener('mousedown', onDown);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('mousedown', onDown);
            document.removeEventListener('keydown', onKey);
        };
    }, [open]);

    const current = options.find((o) => o.value === value);

    return (
        <div ref={ref} style={{ position: 'relative' }}>
            <button
                type="button"
                aria-label={label}
                aria-haspopup="listbox"
                aria-expanded={open}
                onClick={() => setOpen((o) => !o)}
                style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.9rem',
                    minWidth: '10.5rem',
                    padding: '0.75rem 1.1rem 0.75rem 1.3rem',
                    borderWidth: 1,
                    borderStyle: 'solid',
                    borderColor: current ? 'var(--maroon)' : 'var(--border)',
                    borderRadius: '999px',
                    background: '#fff',
                    font: 'inherit',
                    fontSize: '0.92rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    ...(current ? { background: 'var(--maroon)', color: 'var(--gold)' } : {}),
                }}
            >
                <span>{current ? current.label : label}</span>
                <ChevronDown
                    size={17}
                    strokeWidth={2.2}
                    style={{ flex: 'none', transition: 'transform .15s', transform: open ? 'rotate(180deg)' : 'none' }}
                />
            </button>

            {open && (
                <ul
                    role="listbox"
                    style={{
                        position: 'absolute',
                        top: 'calc(100% + 0.45rem)',
                        left: 0,
                        zIndex: 30,
                        minWidth: '100%',
                        maxHeight: '16rem',
                        overflowY: 'auto',
                        margin: 0,
                        padding: '0.35rem',
                        listStyle: 'none',
                        background: '#fff',
                        border: '1px solid var(--border)',
                        borderRadius: '1rem',
                        boxShadow: '0 14px 30px rgba(17, 17, 17, 0.16)',
                    }}
                >
                    {options.map((o) => {
                        const selected = o.value === value;
                        return (
                            <li key={o.value} role="option" aria-selected={selected}>
                                <button
                                    type="button"
                                    onMouseEnter={() => setHover(o.value)}
                                    onMouseLeave={() => setHover(null)}
                                    onClick={() => { onChange(o.value); setOpen(false); }}
                                    style={{
                                        display: 'block',
                                        width: '100%',
                                        padding: '0.65rem 0.95rem',
                                        border: 0,
                                        borderRadius: '0.7rem',
                                        background: selected ? '#F5EEDC' : hover === o.value ? '#FAF5E8' : 'transparent',
                                        color: 'inherit',
                                        font: 'inherit',
                                        fontSize: '0.9rem',
                                        fontWeight: selected ? 700 : 500,
                                        textAlign: 'left',
                                        whiteSpace: 'nowrap',
                                        cursor: 'pointer',
                                    }}
                                >
                                    {o.label}
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}

// Berlin facilities are priced in euros
const currencyOf = (campus) => (campus === 'BERLIN' ? 'EUR' : 'EGP');

const ROLE_LABELS = { STUDENT: 'students', STAFF: 'staff', COACH: 'coaches', EXTERNAL_GUEST: 'external users' };

/* ----- helpers ----- */
// the campus name used by the backend that belongs to the chosen campus button
const matchUniversity = (universities, campus) => {
    const norm = (s) => String(s).toLowerCase();
    return universities.find((u) => {
        const n = norm(u);
        if (campus === 'BERLIN') return n.includes('berlin');
        if (campus === 'GUC') return n.includes('guc');
        return n.includes('giu') && !n.includes('berlin');
    });
};

// the campus button that belongs to a backend university name
const campusOfUniversity = (university) => {
    const n = String(university).toLowerCase();
    if (n.includes('berlin')) return 'BERLIN';
    if (n.includes('guc')) return 'GUC';
    return 'GIU';
};

const noBookings = async () => [];

const pick = (obj, keys) => {
    for (const k of keys) if (obj?.[k] != null && obj[k] !== '') return obj[k];
    return null;
};

const imageOf = (f) => {
    const img = pick(f, ['image', 'imageUrl', 'photo', 'picture', 'thumbnail']) ?? f?.images?.[0] ?? null;
    return typeof img === 'object' && img ? (img.url ?? null) : img;
};

const rulesOf = (f) => {
    const r = pick(f, ['rules', 'guidelines', 'rulesAndGuidelines']);
    if (Array.isArray(r)) return r.map(String).filter(Boolean);
    if (typeof r === 'string') return r.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    return [];
};

export default function Booking() {
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const rescheduleId = params.get('reschedule');          // set when coming from "Reschedule" on the home page
    const rescheduling = Boolean(rescheduleId);
    const { data: user, reload: reloadUser } = useAsync(getCurrentUser, null);
    const { data: allFacilities, loading, error, reload } = useAsync(getFacilities, []);

    const { data: bookings, loading: bookingsLoading } = useAsync(rescheduling ? getBookings : noBookings, []);
    const original = useMemo(
        () => (rescheduling ? bookings.find((b) => String(b.id) === String(rescheduleId)) ?? null : null),
        [rescheduling, bookings, rescheduleId]
    );
    const [rescheduleError, setRescheduleError] = useState(null);
    const [preloaded, setPreloaded] = useState(false);

    const [campus, setCampus] = useState('GIU');
    const [category, setCategory] = useState(null);
    const [building, setBuilding] = useState(null);      // building > floor > room
    const [floor, setFloor] = useState(null);
    const [facilityId, setFacilityId] = useState('');
    const [campusVenueList, setCampusVenueList] = useState(null);

    // the chosen date & time, remembered together with the facility it was chosen for
    const [selection, setSelection] = useState(null);      // { facilityId, scheduleId, date, start, end }
    const [pickerOpen, setPickerOpen] = useState(false);
    const closePicker = useCallback(() => setPickerOpen(false), []);

    // the 5-minute hold and the payment popup
    const [held, setHeld] = useState(null);                // response of POST /bookings/hold
    const heldIdRef = useRef(null);
    const [reserving, setReserving] = useState(false);
    const [reserveError, setReserveError] = useState(null);

    // Keep ref synced with active unpaid hold so navigating away / closing tab releases the slot immediately
    useEffect(() => {
        heldIdRef.current = held?.data?.id ?? null;
    }, [held]);

    useEffect(() => {
        const releaseOnLeave = () => {
            if (heldIdRef.current && window.TripleG1D_API?.releaseHold) {
                const id = heldIdRef.current;
                heldIdRef.current = null;
                window.TripleG1D_API.releaseHold(id, { keepalive: true });
            }
        };
        window.addEventListener('beforeunload', releaseOnLeave);
        return () => {
            window.removeEventListener('beforeunload', releaseOnLeave);
            releaseOnLeave();
        };
    }, []);

    const universities = useMemo(() => [...new Set(allFacilities.map((f) => f.university))], [allFacilities]);
    const university = useMemo(() => matchUniversity(universities, campus), [universities, campus]);

    // load the facilities of the chosen campus
    useEffect(() => {
        setCampusVenueList(null);
        if (!university) return;
        let cancelled = false;
        (async () => {
            try {
                const res = await window.TripleG1D_API.getFacilities(university, 'en');
                const list = Array.isArray(res) ? res : (res?.data ?? []);
                if (!cancelled) setCampusVenueList(list.map(toFacility));
            } catch {
                // fallback to the filtered list below
            }
        })();
        return () => { cancelled = true; };
    }, [university]);

    // Reschedule: open the same facility the user booked, with its campus and category already chosen
    useEffect(() => {
        if (!rescheduling || preloaded || bookingsLoading || loading) return;
        if (!original) {
            setRescheduleError({ message: 'We could not find the booking you want to reschedule.' });
            return;
        }
        if (!allFacilities.length) return;
        const f =
            allFacilities.find((x) => String(x.id) === String(original.facilityId ?? original.facility?.id)) ??
            allFacilities.find((x) => x.label === original.title);
        if (!f) {
            setRescheduleError({ message: 'We could not find the facility of this booking.' });
            return;
        }
        setCampus(campusOfUniversity(f.university));
        setCategory(categoryOf(f));
        setFacilityId(String(f.id));
        setPreloaded(true);
    }, [rescheduling, preloaded, bookingsLoading, loading, original, allFacilities]);

    // only open facilities are shown to users (closed, event and tournament facilities are hidden)
    const campusFacilities = useMemo(
        () => (campusVenueList ?? allFacilities.filter((f) => f.university === university)).filter((f) => f.isOpen),
        [campusVenueList, allFacilities, university]
    );

    // facilities of the chosen category. If none of the campus facilities has a category yet,
    // all of them are shown so the flow can still be tested.
    const anyTagged = useMemo(() => campusFacilities.some((f) => categoryOf(f)), [campusFacilities]);
    const categoryFacilities = useMemo(() => {
        if (!category) return [];
        return anyTagged ? campusFacilities.filter((f) => categoryOf(f) === category) : campusFacilities;
    }, [category, anyTagged, campusFacilities]);

    const facility = useMemo(
        () => campusFacilities.find((f) => String(f.id) === facilityId) ?? null,
        [campusFacilities, facilityId]
    );

    // Tutorial rooms and labs, laboratories and lecture / exam halls are chosen building > floor > room.
    // The buildings and floors are the same lists the admin uses in the "Add facility" form,
    // and a room only shows up once the admin has added it to that building and floor.
    const usesBuildings =
        Boolean(category) && /tutorial|laborator|lecture/i.test(`${CATEGORY[category]?.title ?? ''} ${category}`);
    const showRooms = !usesBuildings || Boolean(building && floor);
    const rooms = usesBuildings
        ? categoryFacilities.filter((f) => sameValue(f.building, building) && sameValue(f.floor, floor))
        : categoryFacilities;

    const chooseCampus = (v) => {
        setCampus(v);
        setCategory(null);
        setBuilding(null);
        setFloor(null);
        setFacilityId('');
        setSelection(null);
        setReserveError(null);
    };

    const chooseBuilding = (b) => {
        setBuilding(b);
        setFloor(null);
        setFacilityId('');
    };

    const chooseFloor = (value) => {
        setFloor(value);
        setFacilityId('');
    };

    const chooseCategory = (key) => {
        setCategory(key);
        setBuilding(null);
        setFloor(null);
        setFacilityId('');
        setSelection(null);
    };

    const openFacility = (f) => {
        setFacilityId(String(f.id));
        setSelection(null);
        setReserveError(null);
        window.scrollTo({ top: 0 });
    };

    const backToList = () => {
        setFacilityId('');
        setSelection(null);
        setReserveError(null);
    };

    // a date & time only counts if it was picked for the facility that is selected right now
    const dateTime = selection && facility && selection.facilityId === facility.id ? selection : null;

    // one slot, or two slots in a row (uses explicit 2-slot price; backend confirms the exact price when held)
    const slotCount = dateTime?.slots ?? 1;
    const scheduleArg = slotCount > 1 ? dateTime.scheduleIds : dateTime?.scheduleId;
    const fee = facility && user ? priceFor(facility, user.role, dateTime?.start, slotCount) : null;
    const currency = currencyOf(campus);          // Berlin facilities are priced in EUR
    const canReserve = Boolean(facility?.isOpen && dateTime?.scheduleId) && !reserving;

    const dateHint = !facility
        ? 'Choose where you want to book first'
        : `This facility is closed right now (${facility.venueState.replace('_', ' ').toLowerCase()})`;

    // Reschedule: the booking is already paid, so only the day & time change (no hold, no payment)
    const confirmReschedule = async () => {
        setReserveError(null);
        setReserving(true);
        try {
            await window.TripleG1D_API.rescheduleBooking(original.id, scheduleArg);
            notify({ kind: 'info', title: 'Booking rescheduled', text: `${facility?.label ?? original.title} was moved to a new day and time.`, to: '/past-bookings' });
            reloadUser();
            navigate('/past-bookings', { state: { newBookingId: original.id } });
        } catch (err) {
            setReserveError(err.message);
            if (err.status === 409 || err.status === 400) setSelection(null);
        } finally {
            setReserving(false);
        }
    };

    // STEP 1: hold the slot for 5 minutes via TripleG1D_API.holdSlot(facilityId, scheduleId), then open the payment popup
    const reserve = async () => {
        setReserveError(null);
        setReserving(true);
        try {
            const result = await window.TripleG1D_API.holdSlot(facility.id, scheduleArg);
            setHeld(result);
        } catch (err) {
            setReserveError(err.message);
            if (err.status === 409 || err.status === 400) setSelection(null);
        } finally {
            setReserving(false);
        }
    };

    // Close the payment modal -> immediately release the unpaid hold so the slot unlocks right away with zero penalty
    const closePay = () => {
        const idToRelease = heldIdRef.current ?? held?.data?.id;
        heldIdRef.current = null;
        setHeld(null);
        if (idToRelease && window.TripleG1D_API?.releaseHold) {
            window.TripleG1D_API.releaseHold(idToRelease).catch(() => { });
        }
    };

    // STEP 2: pay via TripleG1D_API.checkout({ facilityId, scheduleId, paymentMethod, mobileWalletPhone, discountCode })
    const handlePay = async ({ method, paymentMethod: mappedMethod, mobileWalletPhone, details, discountCode }) => {
        const chosenMethod =
            mappedMethod ||
            (method === 'cash'
                ? 'CASH'
                : method === 'card'
                    ? 'CARD'
                    : method === 'mobile_wallet'
                        ? 'MOBILE_WALLET'
                        : 'UNIVERSITY_CREDIT');

        let checkoutResult;
        try {
            checkoutResult = await window.TripleG1D_API.checkout({
                facilityId: facility.id,
                scheduleId: scheduleArg,
                bookingId: held?.data?.id,
                paymentMethod: chosenMethod,
                mobileWalletPhone: mobileWalletPhone || details?.mobileWalletPhone || details?.phone || null,
                cardLast4: details?.last4 || null,
                discountCode: discountCode || null,
            });
        } catch (err) {
            notify({ kind: 'danger', title: 'Payment declined', text: `Your payment for ${facility.label} was declined. ${err.message ?? ''}`.trim() });
            throw err;
        }
        // Hold is now confirmed — clear ref BEFORE navigating so unmount cleanup never tries to release it
        heldIdRef.current = null;
        const paidTotal = Number(checkoutResult?.data?.pricingBreakdown?.totalAmount ?? held?.pricing?.totalAmount ?? fee ?? 0);
        notify({ kind: 'info', title: 'Payment successful', text: `${paidTotal === 0 ? 'Free visit' : `${currency} ${paidTotal}`} confirmed for ${facility.label}.`, to: '/wallet' });
        notify({ kind: 'info', title: 'Booking confirmed', text: `${facility.label} is booked. Your QR pass is in your bookings.`, to: '/past-bookings' });

        const confirmedBookingId = checkoutResult?.data?.booking?.id ?? held?.data?.id;
        let qrCodeImage = null;
        if (confirmedBookingId) {
            try {
                const qrData = await window.TripleG1D_API.getTicketQR(confirmedBookingId);
                qrCodeImage = qrData?.qrCodeImage ?? qrData?.qrCode ?? null;
            } catch {
                // QR can also be fetched when viewing summary
            }
        }

        reloadUser();
        setHeld(null);
        navigate('/past-bookings', {
            state: {
                newBookingId: confirmedBookingId,
                qrCodeImage,
            },
        });
    };

    /* ----- facility details (same page) ----- */
    const image = facility ? imageOf(facility) : null;
    const description = facility ? pick(facility, ['description', 'details', 'about']) : null;
    const rules = facility ? rulesOf(facility) : [];

    return (
        <div className="booking">
            <Header user={user} hasUnread={user?.hasUnreadNotifications} />

            {facility ? (
                <main className="bk-hub container">
                    <button type="button" className="bk-crumb" onClick={rescheduling ? () => navigate('/home') : backToList}>
                        <ArrowLeft size={16} strokeWidth={2} />
                        {rescheduling ? ' Back to home' : <> Back to {category ? CATEGORY[category].title : 'facilities'}</>}
                    </button>

                    <div className="bk-detail">
                        <div className="bk-detail__main">
                            <div className="bk-detail__img">
                                {image
                                    ? <img src={image} alt={facility.label} />
                                    : <span className="bk-detail__ph"><ImageIcon size={44} strokeWidth={1.4} /></span>}
                            </div>

                            <section className="card bk-detail__info">
                                <h1>{facility.label}</h1>
                                <p className="bk-detail__where"><MapPin size={15} strokeWidth={1.8} /> {facility.where}</p>
                                {description && <p className="bk-detail__desc">{description}</p>}
                            </section>

                            {rules.length > 0 ? (
                                <section className="card bk-detail__rules">
                                    <h2>Rules &amp; Guidelines</h2>
                                    <ul>
                                        {rules.map((r) => <li key={r}>{r}</li>)}
                                    </ul>
                                </section>
                            ) : (
                                <GuidelinesCard />
                            )}
                        </div>

                        <aside className="card bk-detail__side">
                            <div>
                                {rescheduling ? (
                                    <>
                                        <p className="reserve-bar__label">Rescheduling your booking</p>
                                        <p className="bk-detail__desc">
                                            You have already paid. Choose a new day and time, then confirm. Nothing else can be changed.
                                        </p>
                                    </>
                                ) : (
                                    <>
                                        <p className="reserve-bar__label">
                                            Price{user ? ` for ${ROLE_LABELS[user.role] ?? 'you'}` : ''}
                                        </p>
                                        <p className="bk-detail__fee">
                                            {facility.isFree ? 'Free' : fee != null ? `${currency} ${fee}` : '—'}
                                        </p>
                                    </>
                                )}
                            </div>

                            <DateTimeField
                                value={dateTime}
                                disabled={!facility.isOpen}
                                hint={dateHint}
                                onClick={() => setPickerOpen(true)}
                            />

                            {reserveError && <p className="inline-error" role="alert">{reserveError}</p>}

                            <button type="button" className="btn btn--maroon bk-detail__pay" disabled={!canReserve} onClick={rescheduling ? confirmReschedule : reserve}>
                                {rescheduling
                                    ? (reserving ? 'Saving…' : 'Confirm Reschedule')
                                    : (reserving ? 'Holding slot…' : 'Book & Pay')} <ArrowRight size={20} strokeWidth={2} />
                            </button>
                        </aside>
                    </div>
                </main>
            ) : rescheduling ? (
                <main className="bk-hub container">
                    <PageStatus loading={!rescheduleError} error={rescheduleError} onRetry={() => navigate('/home')} />
                </main>
            ) : (
                <main className="bk-hub container">
                    <h1 className="bk-title">Book NOW</h1>

                    <h2 className="bk-section"><Info size={20} strokeWidth={1.8} /> Select Campus</h2>
                    <div className="bk-campus" role="tablist" aria-label="Campus">
                        {BOOKING_CAMPUSES.map((c) => (
                            <button
                                key={c.value}
                                type="button"
                                role="tab"
                                aria-selected={campus === c.value}
                                className={`bk-campus__pill${campus === c.value ? ' bk-campus__pill--on' : ''}`}
                                onClick={() => chooseCampus(c.value)}
                            >
                                {c.label}
                            </button>
                        ))}
                    </div>

                    <h2 className="bk-section"><Layers size={20} strokeWidth={1.8} /> Browse Resources</h2>
                    <div className="bk-list">
                        {CAMPUS_CATEGORIES[campus].map((key) => {
                            const { title, text, Icon } = CATEGORY[key];
                            return (
                                <button
                                    key={key}
                                    type="button"
                                    aria-pressed={category === key}
                                    className={`bk-item${category === key ? ' bk-item--on' : ''}`}
                                    onClick={() => chooseCategory(key)}
                                >
                                    <span className="bk-item__icon"><Icon size={26} strokeWidth={1.6} /></span>
                                    <span className="bk-item__text">
                                        <strong>{title}</strong>
                                        <small>{text}</small>
                                    </span>
                                    <ChevronRight className="bk-item__arrow" size={22} strokeWidth={1.8} />
                                </button>
                            );
                        })}

                        {/* building and floor: next to the last category button */}
                        {usesBuildings && (
                            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', gridColumn: 'span 2' }}>
                                <PillDropdown
                                    label="Building"
                                    value={building}
                                    options={buildingsOf(campus).map((b) => ({ value: b, label: `Building ${b}` }))}
                                    onChange={chooseBuilding}
                                />

                                {building && (
                                    <PillDropdown
                                        label="Floor"
                                        value={floor}
                                        options={floorsOf(campus, building).map((fl) => ({ value: fl.value, label: fl.label }))}
                                        onChange={chooseFloor}
                                    />
                                )}
                            </div>
                        )}
                    </div>

                    {/* facilities of the chosen category */}
                    {category && (
                        <>
                            <h2 className="bk-section"><MapPin size={20} strokeWidth={1.8} /> {CATEGORY[category].title}</h2>

                            {loading || error ? (
                                <PageStatus loading={loading} error={error} onRetry={reload} />
                            ) : (
                                <>
                                    {!showRooms && (
                                        <p className="bk-empty">Choose a building and a floor to see the rooms.</p>
                                    )}

                                    {showRooms && (rooms.length === 0 ? (
                                        <p className="bk-empty">
                                            {usesBuildings
                                                ? 'No rooms have been added to this floor yet.'
                                                : 'No facilities have been added here yet.'}
                                        </p>
                                    ) : (
                                        <div className="bk-facs">
                                            {rooms.map((f) => {
                                                const img = imageOf(f);
                                                return (
                                                    <button
                                                        key={f.id}
                                                        type="button"
                                                        className="bk-fac"
                                                        style={{ display: 'flex', flexDirection: 'column', height: 'auto', minHeight: 0, overflow: 'hidden', textAlign: 'left' }}
                                                        onClick={() => openFacility(f)}
                                                    >
                                                        <span
                                                            className="bk-fac__img"
                                                            style={{ display: 'grid', placeItems: 'center', width: '100%', height: '10rem', flex: 'none', overflow: 'hidden' }}
                                                        >
                                                            {img
                                                                ? <img src={img} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                                                : <ImageIcon size={30} strokeWidth={1.4} />}
                                                        </span>
                                                        <span className="bk-fac__body" style={{ display: 'block', flex: 'none', padding: '0.75rem 0.9rem 0.9rem' }}>
                                                            <strong>{f.label}</strong>
                                                        </span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    ))}
                                </>
                            )}
                        </>
                    )}
                </main>
            )}

            <Footer />

            {pickerOpen && facility && (
                <DateTimePickerModal
                    facility={facility}
                    value={dateTime}
                    onSelect={(picked) => setSelection({ facilityId: facility.id, ...picked })}
                    onClose={closePicker}
                />
            )}

            <PaymentModal
                open={Boolean(held) && !rescheduling}
                amount={Number(held?.pricing?.totalAmount ?? fee ?? 0)}
                currency={currency}
                walletBalance={Number(user?.universityCredit ?? 0)}
                defaultMethod={user?.role === 'EXTERNAL_GUEST' ? 'card' : 'wallet'}
                discountCode={user?.discountCode ?? ''}
                checkoutType="BOOKING"
                onClose={closePay}
                onPay={handlePay}
            />
        </div>
    );
}