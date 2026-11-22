import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, TriangleAlert, MapPin, Users } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import { useAsync } from '../../hooks/useAsync';
import { getMyPrograms } from '../../api/programs';
import { addDays, buildWeek, enrolledOf, sameDay, startOfWeek } from '../../utils/programs';
import '../../styles/coach.css';

const fmtShort = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

export default function Schedule() {
    const { data: programs, loading, error, reload } = useAsync(getMyPrograms, []);
    const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
    const today = new Date();

    const week = useMemo(() => buildWeek(programs || [], weekStart), [programs, weekStart]);
    const total = week.reduce((s, d) => s + d.events.length, 0);
    const clashes = week.reduce((s, d) => s + d.events.filter((e) => e.clash).length, 0);
    const isThisWeek = sameDay(weekStart, startOfWeek(today));

    return (
        <div className="coach de">
            <Header homePath="/coach/home" />

            <main className="container coach__main coach__main--wide">
                <header className="coach__head">
                    <h1>My schedule</h1>
                    <p>Every program you post is added here automatically, based on its dates, days and time.</p>
                </header>

                {loading || error ? (
                    <PageStatus loading={loading} error={error} onRetry={reload} />
                ) : (
                    <>
                        <div className="sch-bar">
                            <div className="sch-nav">
                                <button type="button" className="sch-btn" onClick={() => setWeekStart(addDays(weekStart, -7))} aria-label="Previous week">
                                    <ChevronLeft size={18} />
                                </button>
                                <strong className="sch-range">{fmtShort(weekStart)} - {fmtShort(addDays(weekStart, 6))}, {addDays(weekStart, 6).getFullYear()}</strong>
                                <button type="button" className="sch-btn" onClick={() => setWeekStart(addDays(weekStart, 7))} aria-label="Next week">
                                    <ChevronRight size={18} />
                                </button>
                                {!isThisWeek && (
                                    <button type="button" className="sch-today" onClick={() => setWeekStart(startOfWeek(new Date()))}>
                                        This week
                                    </button>
                                )}
                            </div>
                            <span className="pass-pill">{total} {total === 1 ? 'session' : 'sessions'} this week</span>
                        </div>

                        {clashes > 0 && (
                            <p className="sch-warn" role="status">
                                <TriangleAlert size={16} /> Some sessions overlap this week. They are marked below.
                            </p>
                        )}

                        <div className="sch-grid">
                            {week.map((day) => (
                                <section key={day.name} className={`sch-day${sameDay(day.date, today) ? ' sch-day--today' : ''}`}>
                                    <header className="sch-day__head">
                                        <strong>{day.name}</strong>
                                        <span>{fmtShort(day.date)}</span>
                                    </header>

                                    {day.events.length === 0 ? (
                                        <p className="sch-free">Free</p>
                                    ) : (
                                        day.events.map((e) => (
                                            <Link
                                                key={e.program.id}
                                                to={`/coach/programs/${e.program.id}`}
                                                className={`sch-ev sch-ev--${e.color}${e.clash ? ' sch-ev--clash' : ''}`}
                                            >
                                                <span className="sch-ev__time">{e.program.startTime} - {e.program.endTime}</span>
                                                <strong>{e.program.title}</strong>
                                                <span className="sch-ev__line"><MapPin size={13} /> {[e.program.university, e.program.whereLabel].filter(Boolean).join(' · ')}</span>
                                                <span className="sch-ev__line"><Users size={13} /> {enrolledOf(e.program)}/{e.program.capacity}</span>
                                                {e.clash && <span className="sch-ev__clash">Overlaps</span>}
                                            </Link>
                                        ))
                                    )}
                                </section>
                            ))}
                        </div>
                    </>
                )}
            </main>

            <Footer />
        </div>
    );
}