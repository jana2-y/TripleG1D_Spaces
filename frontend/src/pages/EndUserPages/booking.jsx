import { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { GraduationCap, MapPin, SlidersHorizontal, ArrowRight } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import SelectField from '../../components/SelectField';
import DateTimeField from '../../components/Datetimefield';
import DateTimePickerModal from '../../components/Datetimepickermodal';
import PaymentModal from '../../components/PaymentModal';
import GuidelinesCard from '../../components/Guidelinescard';
import PageStatus from '../../components/PageStatus';

import { useAsync } from '../../hooks/useAsync';
import { getCurrentUser } from '../../api/users';
import { getFacilities, priceFor } from '../../api/facilities';
import { holdSlot, checkout, cancelBooking } from '../../api/bookings';
import '../../styles/Booking.css';
import '../../styles/payment.css';

export default function Booking() {
    const navigate = useNavigate();
    const { data: user } = useAsync(getCurrentUser, null);
    const { data: facilities, loading, error, reload } = useAsync(getFacilities, []);

    // the dropdown choices
    const [university, setUniversity] = useState('');
    const [facilityId, setFacilityId] = useState('');

    // the chosen date & time, remembered together with the facility it was chosen for
    const [selection, setSelection] = useState(null);      // { facilityId, date, start, end }
    const [pickerOpen, setPickerOpen] = useState(false);
    const closePicker = useCallback(() => setPickerOpen(false), []);

    // the 5-minute hold and the payment popup
    const [held, setHeld] = useState(null);                // response of POST /bookings/hold
    const [reserving, setReserving] = useState(false);
    const [reserveError, setReserveError] = useState(null);

    const universities = useMemo(() => [...new Set(facilities.map((f) => f.university))], [facilities]);
    const campusFacilities = useMemo(() => facilities.filter((f) => f.university === university), [facilities, university]);
    const facility = useMemo(() => facilities.find((f) => String(f.id) === facilityId) ?? null, [facilities, facilityId]);

    const chooseUniversity = (v) => { setUniversity(v); setFacilityId(''); };

    // a date & time only counts if it was picked for the facility that is selected right now
    const dateTime = selection && facility && selection.facilityId === facility.id ? selection : null;

    const fee = facility && user ? priceFor(facility, user.role, dateTime?.start) : null;
    const canReserve = Boolean(facility?.isOpen && dateTime) && !reserving;

    const dateHint = !facility
        ? 'Choose where you want to book first'
        : `This facility is closed right now (${facility.venueState.replace('_', ' ').toLowerCase()})`;

    // STEP 1: hold the slot for 5 minutes, then open the payment popup
    const reserve = async () => {
        setReserveError(null);
        setReserving(true);
        try {
            const result = await holdSlot({
                facilityId: facility.id,
                date: dateTime.date,
                start: dateTime.start,
                end: dateTime.end,
            });
            setHeld(result);
        } catch (err) {
            setReserveError(err.message);
            if (err.status === 409) setSelection(null);      // someone else took it: pick again
        } finally {
            setReserving(false);
        }
    };

    // closing the popup without paying frees the slot straight away
    const closePay = () => {
        if (held) cancelBooking({ id: held.data.id }).catch(() => { });
        setHeld(null);
    };

    // STEP 2: pay. If this throws, the popup shows the message and stays open.
    const handlePay = async ({ method }) => {
        const isGuest = user?.role === 'EXTERNAL_GUEST';
        if (!isGuest && method !== 'wallet') {
            throw new Error('Students and staff pay with University Credit. Choose TripleG1D Account Wallet.');
        }
        if (isGuest && method !== 'card') {
            throw new Error('External guests can pay by card only for now.');
        }

        await checkout({
            bookingId: held.data.id,
            paymentGateway: isGuest ? 'PAYMOB' : 'UNIVERSITY_CREDIT',
        });
        setHeld(null);
        navigate('/past-bookings');          // the new booking shows under "Active"
    };

    return (
        <div className="booking">
            <Header hasUnread={user?.hasUnreadNotifications} />

            <main className="container booking__main">
                <div>
                    <h1 className="booking__title">Book a Facility</h1>
                    <p className="booking__sub">
                        Select your campus and slot to instantly lock your reservation across collegiate athletic grounds.
                    </p>
                </div>

                {loading || error ? (
                    <PageStatus loading={loading} error={error} onRetry={reload} />
                ) : (
                    <>
                        <div className="booking__grid">
                            <section className="card">
                                <div className="card__head">
                                    <h2 className="card__title"><SlidersHorizontal size={20} strokeWidth={1.8} /> Reservation Matrix</h2>
                                    <span className="step-badge">Step 1 of 2</span>
                                </div>

                                <div className="matrix">
                                    <SelectField
                                        label="Choose Campus"
                                        icon={GraduationCap}
                                        placeholder="Select campus"
                                        options={universities}
                                        value={university}
                                        onChange={chooseUniversity}
                                    />

                                    <SelectField
                                        label="Choose Facility"
                                        icon={MapPin}
                                        placeholder={university ? 'Select facility' : 'Choose a campus first'}
                                        options={campusFacilities.map((f) => ({
                                            value: String(f.id),
                                            label: f.isOpen ? f.label : `${f.label} (closed)`,
                                        }))}
                                        value={facilityId}
                                        onChange={setFacilityId}
                                        disabled={!university}
                                    />

                                    <div className="matrix__wide">
                                        <DateTimeField
                                            value={dateTime}
                                            disabled={!facility || !facility.isOpen}
                                            hint={dateHint}
                                            onClick={() => setPickerOpen(true)}
                                        />
                                    </div>
                                </div>
                            </section>

                            <GuidelinesCard />
                        </div>

                        {reserveError && <p className="inline-error" role="alert">{reserveError}</p>}

                        <section className="reserve-bar">
                            <div>
                                <p className="reserve-bar__label">Total booking fee</p>
                                <p className="reserve-bar__fee">{fee != null ? `${fee} EGP` : '—'}</p>
                            </div>

                            <button type="button" className="btn btn--maroon reserve-bar__btn" disabled={!canReserve} onClick={reserve}>
                                {reserving ? 'Holding slot…' : 'Reserve'} <ArrowRight size={20} strokeWidth={2} />
                            </button>
                        </section>
                    </>
                )}
            </main>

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
                open={Boolean(held)}
                amount={Number(held?.pricing?.totalAmount ?? 0)}
                walletBalance={Number(user?.universityCredit ?? 0)}
                onClose={closePay}
                onPay={handlePay}
            />
        </div>
    );
}