import { Clock, FileText, X, History } from 'lucide-react';

const formatDate = (iso) =>
    new Date(iso).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });

const formatTime = (iso) =>
    new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

export default function BookingCard({ booking, onView, onCancel, onReschedule }) {
    const { startsAt, endsAt, venue, category, title } = booking;

    return (
        <article className="booking-card">
            <div className="booking-card__top">
                <div className="booking-card__row">
                    <div>
                        <p className="booking-card__date">{formatDate(startsAt)}</p>
                        <p className="booking-card__venue">{venue}</p>
                    </div>
                    <span className="time-pill">
                        <Clock size={15} strokeWidth={2} />
                        {formatTime(startsAt)} - {formatTime(endsAt)}
                    </span>
                </div>

                <span className="chip"><i className="chip__dot" />{category}</span>
                <h3 className="booking-card__title">{title}</h3>
            </div>

            <div className="booking-card__actions">
                <button type="button" className="btn btn--white btn--full" onClick={() => onView(booking)}>
                    <FileText size={17} strokeWidth={1.8} /> View Booking Summary
                </button>
                <div className="booking-card__split">
                    <button type="button" className="btn btn--danger" onClick={() => onCancel(booking)}>
                        <X size={15} strokeWidth={2} /> Cancel Booking
                    </button>
                    <button type="button" className="btn btn--sand" onClick={() => onReschedule(booking)}>
                        <History size={15} strokeWidth={2} /> Reschedule
                    </button>
                </div>
            </div>
        </article>
    );
}