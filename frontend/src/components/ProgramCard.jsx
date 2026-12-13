import { Link } from 'react-router-dom';
import { CalendarDays, Clock, MapPin, Users } from 'lucide-react';
import { fmtDate, money, whereOf, enrolledOf } from '../utils/programs';

// Used on "My programs". Clicking the card opens the program details.
export default function ProgramCard({ p }) {
    const enrolled = enrolledOf(p);
    const pct = p.capacity ? Math.min(100, Math.round((enrolled / p.capacity) * 100)) : 0;

    return (
        <Link to={`/coach/programs/${p.id}`} className="program-card program-card--link">
            <div className="program-card__img" style={{ backgroundImage: `url(${p.image})` }}>
                <span className="chip"><i className="chip__dot" />{p.categoryLabel}</span>
            </div>
            <div className="program-card__body">
                <h3>{p.title}</h3>
                <ul className="program-card__meta">
                    <li><CalendarDays size={15} /> {fmtDate(p.startDate)} - {fmtDate(p.endDate)}</li>
                    <li><Clock size={15} /> {p.days.join(', ')} · {p.startTime} - {p.endTime}</li>
                    <li><MapPin size={15} /> {whereOf(p)}</li>
                    <li><Users size={15} /> {enrolled}/{p.capacity} students · {p.sessions} sessions</li>
                </ul>
                <div className="fill" aria-hidden="true"><span style={{ width: `${pct}%` }} /></div>
                <p className="program-card__price">{money(p.cost)}</p>
            </div>
        </Link>
    );
}