import { Link } from 'react-router-dom';
import { Zap, Flag, FolderOpen, ChevronRight, ArrowRight, Dumbbell, CalendarCheck, History } from 'lucide-react';
import '../styles/quickActionHub.css';

const smallActions = [
    { to: '/training', title: 'Training Programs', text: 'Camps, drills & clinics', Icon: Dumbbell },
    { to: '/events', title: 'Events', text: 'Tournaments & showcases', Icon: CalendarCheck },
    { to: '/past-bookings', title: 'Past Bookings', text: 'Receipts & session logs', Icon: History },
];

export default function QuickActionHub({ enrolledPrograms = 0 }) {
    return (
        <section className="hub">
            <h2 className="hub__title"><Zap size={20} strokeWidth={1.8} /> Quick Action Hub</h2>

            <div className="hub__grid">
                <Link to="/booking" className="hub-card hub-card--book">
                    <span className="hub-card__icon hub-card__icon--glass"><Flag size={24} strokeWidth={1.8} /></span>
                    <div className="hub-card__body">
                        <h3>Book NOW!!</h3>
                        <p>Reserve turf, court or arena instantly</p>
                    </div>
                    <span className="hub-card__cta">Instant Reserve <ArrowRight size={16} /></span>
                </Link>

                <Link to="/my-programs" className="hub-card hub-card--programs">
                    <span className="hub-card__icon"><FolderOpen size={24} strokeWidth={1.8} /></span>
                    <div className="hub-card__body">
                        <h3>My Programs</h3>
                        <p>Active rosters, passes & syllabus</p>
                    </div>
                    <span className="hub-card__count">
                        <span className="hub-card__count-top"><b>{enrolledPrograms}</b> <ChevronRight size={14} /></span>
                        Enrolled
                    </span>
                </Link>

                {smallActions.map(({ to, title, text, Icon }) => (
                    <Link key={to} to={to} className="hub-card hub-card--small">
                        <span className="hub-card__icon hub-card__icon--sm"><Icon size={20} strokeWidth={1.8} /></span>
                        <div className="hub-card__body">
                            <h3>{title}</h3>
                            <p>{text}</p>
                        </div>
                        <ChevronRight className="hub-card__arrow" size={22} strokeWidth={1.6} />
                    </Link>
                ))}
            </div>
        </section>
    );
}