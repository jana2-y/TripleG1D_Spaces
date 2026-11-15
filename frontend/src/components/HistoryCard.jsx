import { Clock, MapPin, ArrowRight, Flag, Trophy, Dumbbell } from 'lucide-react';

const categoryIcons = { '5V5 TURF': Flag, TOURNAMENT: Trophy, TRAINING: Dumbbell };
const statusLabels = { active: 'Confirmed', finished: 'Completed', cancelled: 'Cancelled' };

const formatTime = (iso) =>
    new Date(iso).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

// "Sunday, 27 Oct"  (the year is added only when it is not the current year)
const formatDate = (iso) => {
    const d = new Date(iso);
    const weekday = d.toLocaleDateString('en-US', { weekday: 'long' });
    const month = d.toLocaleDateString('en-US', { month: 'short' });
    const year = d.getFullYear() !== new Date().getFullYear() ? ` ${d.getFullYear()}` : '';
    return `${weekday}, ${d.getDate()} ${month}${year}`;
};

export default function HistoryCard({ booking, state, onView }) {
    const { startsAt, endsAt, category, title, description, place, venue } = booking;
    const CategoryIcon = categoryIcons[category] ?? MapPin;

    return (
        <article className={`history-card history-card--${state}`}>
            <div className="history-card__row">
                <span className="history-card__time">
                    <Clock size={15} strokeWidth={2} />
                    {formatTime(startsAt)} – {formatTime(endsAt)}
                </span>
                <span className="history-card__date">{formatDate(startsAt)}</span>
            </div>

            <span className="history-card__chip">
                <CategoryIcon size={13} strokeWidth={2} /> {category}
            </span>

            <h3 className="history-card__title">{title}</h3>
            {description && <p className="history-card__desc">{description}</p>}

            <div className="history-card__strip">
                <span className="history-card__where">
                    <MapPin size={15} strokeWidth={1.8} /> {place ?? venue}{place && venue ? ` · ${venue}` : ''}
                </span>
                <b className={`history-card__status history-card__status--${state}`}>{statusLabels[state]}</b>
            </div>

            <button type="button" className="history-card__btn" onClick={() => onView(booking)}>
                View Booking Summary <ArrowRight size={18} strokeWidth={2} />
            </button>
        </article>
    );
}