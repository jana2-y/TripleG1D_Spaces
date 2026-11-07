import { useEffect, useRef } from 'react';
import { User, MapPin, CalendarDays, Clock, DollarSign, CreditCard, CircleCheck, Info, X } from 'lucide-react';
import '../styles/modal.css';      // shared backdrop
import '../styles/summary.css';

const formatDate = (iso) =>
    new Date(iso).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' });

const formatTime = (iso) =>
    new Date(iso).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

export default function BookingSummaryModal({ booking, user, onClose }) {
    const closeRef = useRef(null);

    useEffect(() => {
        if (!booking) return;

        closeRef.current?.focus();
        const onKey = (e) => e.key === 'Escape' && onClose();
        document.addEventListener('keydown', onKey);

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        return () => {
            document.removeEventListener('keydown', onKey);
            document.body.style.overflow = previousOverflow;
        };
    }, [booking, onClose]);

    if (!booking) return null;

    // Field names the backend should send (see the note in the chat). Missing ones show "—".
    const username = booking.username ?? user?.fullName ?? user?.name ?? '—';
    const place = booking.place ?? booking.venue ?? '—';
    const minutes = Math.round((new Date(booking.endsAt) - new Date(booking.startsAt)) / 60000);
    const price = booking.price != null ? `${booking.price} EGP` : '—';
    const payment = booking.paymentMethod ?? '—';

    return (
        <div className="modal-backdrop" onClick={onClose}>
            <div
                className="summary"
                role="dialog"
                aria-modal="true"
                aria-labelledby="summary-title"
                onClick={(e) => e.stopPropagation()}
            >
                <header className="summary__head">
                    <span className="summary__badge"><CircleCheck size={13} strokeWidth={2} /> TripleG1D Reservation</span>
                    <h2 id="summary-title" className="summary__title">Booking Summary</h2>
                    <p className="summary__sub">Review your confirmed facility reservation details</p>
                </header>

                <dl className="summary__card">
                    <div className="summary__row">
                        <dt><User size={15} strokeWidth={1.8} /> Username</dt>
                        <dd>{username}</dd>
                    </div>

                    <div className="summary__row">
                        <dt><MapPin size={15} strokeWidth={1.8} /> Place</dt>
                        <dd><span className="summary__place">{place}</span></dd>
                    </div>

                    <div className="summary__row">
                        <dt><CalendarDays size={15} strokeWidth={1.8} /> Day &amp; Date</dt>
                        <dd>{formatDate(booking.startsAt)}</dd>
                    </div>

                    <div className="summary__row">
                        <dt><Clock size={15} strokeWidth={1.8} /> Time</dt>
                        <dd>{formatTime(booking.startsAt)} – {formatTime(booking.endsAt)} ({minutes} Mins)</dd>
                    </div>

                    <div className="summary__row">
                        <dt><DollarSign size={15} strokeWidth={1.8} /> Price</dt>
                        <dd className="summary__price">
                            <strong>{price}</strong>
                            <small>{booking.priceNote ?? 'Standard Slot Rate'}</small>
                        </dd>
                    </div>

                    <div className="summary__row">
                        <dt><CreditCard size={15} strokeWidth={1.8} /> Payment Method</dt>
                        <dd><span className="summary__pay"><i />{payment}</span></dd>
                    </div>
                </dl>

                <p className="summary__note">
                    <Info size={16} strokeWidth={1.8} />
                    Present this booking summary or your student/member ID at the pitch gate for fast-track entry.
                </p>

                <footer className="summary__foot">
                    <button ref={closeRef} type="button" className="summary__close" onClick={onClose}>
                        <X size={14} strokeWidth={2} /> Close
                    </button>
                </footer>
            </div>
        </div>
    );
}