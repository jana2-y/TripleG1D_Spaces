import { Link } from 'react-router-dom';
import { CalendarPlus, Trophy } from 'lucide-react';

export default function BookPitchBanner() {
    return (
        <section className="pitch-banner">
            <span className="pitch-banner__icon"><Trophy size={24} strokeWidth={1.8} /></span>

            <div className="pitch-banner__text">
                <h3>Looking to schedule supplementary club pitch time?</h3>
                <p>TripleG1D members can book up to 60 days in advance for outdoor turf and indoor high-performance arenas.</p>
            </div>

            <Link to="/booking" className="btn btn--maroon pitch-banner__btn">
                Book A Pitch <CalendarPlus size={17} strokeWidth={1.8} />
            </Link>
        </section>
    );
}