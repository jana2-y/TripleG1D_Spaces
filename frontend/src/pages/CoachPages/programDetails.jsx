import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Clock, MapPin, Users, Banknote, Layers, Tag, Repeat } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import { useAsync } from '../../hooks/useAsync';
import { getMyPrograms } from '../../api/programs';
import { fmtDate, money, whereOf, enrolledOf, isCompleted } from '../../utils/programs';
import '../../styles/coach.css';

// GIU Berlin and GU in Ulm programs are priced in euros, everything else in EGP
const isEuro = (p) => p.currency === 'EUR' || p.university === 'BERLIN' || p.university === 'ULM';
const priceOf = (p, value) =>
    isEuro(p)
        ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'EUR', currencyDisplay: 'code' }).format(Number(value))
        : money(value);

function Fact({ icon: Icon, label, children }) {
    return (
        <div className="fact">
            <span className="fact__icon"><Icon size={18} /></span>
            <div>
                <dt>{label}</dt>
                <dd>{children}</dd>
            </div>
        </div>
    );
}

export default function ProgramDetails() {
    const { id } = useParams();
    const { data: programs, loading, error, reload } = useAsync(getMyPrograms, []);
    const p = programs?.find((x) => String(x.id) === String(id));

    const enrolled = p ? enrolledOf(p) : 0;
    const pct = p?.capacity ? Math.min(100, Math.round((enrolled / p.capacity) * 100)) : 0;

    return (
        <div className="coach de">
            <Header homePath="/coach/home" />

            <main className="container coach__main">
                <Link to="/coach/programs" className="coach__back"><ArrowLeft size={16} /> Back to my programs</Link>

                {loading || error ? (
                    <PageStatus loading={loading} error={error} onRetry={reload} />
                ) : !p ? (
                    <div className="upcoming__empty">
                        <p>This program could not be found.</p>
                        <Link to="/coach/programs" className="btn btn--maroon">Go to my programs</Link>
                    </div>
                ) : (
                    <>
                        <section className="pd-hero" style={{ backgroundImage: `url(${p.image})` }}>
                            <div className="pd-hero__shade">
                                {p.categoryLabel && <span className="chip"><i className="chip__dot" />{p.categoryLabel}</span>}
                                <h1>{p.title}</h1>
                                <span className={`pd-status${isCompleted(p) ? ' pd-status--done' : ''}`}>
                                    {isCompleted(p) ? 'Completed' : 'Active'}
                                </span>
                            </div>
                        </section>

                        <section className="pd-top">
                            <article className="coach-card">
                                <h2>About this program</h2>
                                <p className="pd-desc">{p.description}</p>
                            </article>

                            <article className="coach-card pd-enroll">
                                <h2>Enrollment</h2>
                                <p className="kpi__value">{enrolled}<small> / {p.capacity}</small></p>
                                <div className="fill" aria-hidden="true"><span style={{ width: `${pct}%` }} /></div>
                                <p className="kpi__note">{p.capacity - enrolled} seats left · {priceOf(p, Number(p.cost) * enrolled)} earned</p>
                                <Link to={`/coach/programs/${p.id}/students`} className="btn btn--maroon pd-students">
                                    <Users size={18} /> Students
                                </Link>
                            </article>
                        </section>

                        <section className="coach-card">
                            <h2>Details</h2>
                            <dl className="facts">
                                <Fact icon={CalendarDays} label="Dates">{fmtDate(p.startDate)} - {fmtDate(p.endDate)}</Fact>
                                <Fact icon={Repeat} label="Days">{p.days.join(', ')} ({p.daysPerWeek} per week)</Fact>
                                <Fact icon={Clock} label="Time">{p.startTime} - {p.endTime}</Fact>
                                <Fact icon={MapPin} label="Location">{whereOf(p)}</Fact>
                                <Fact icon={Layers} label="Sessions">{p.sessions}</Fact>
                                {p.categoryLabel && <Fact icon={Tag} label="Category">{p.categoryLabel}</Fact>}
                                <Fact icon={Banknote} label="Cost for student and staff">{priceOf(p, p.cost)}</Fact>
                                {p.externalCost != null && p.externalCost !== '' && (
                                    <Fact icon={Banknote} label="Cost for external user">{priceOf(p, p.externalCost)}</Fact>
                                )}
                                <Fact icon={Users} label="Capacity">{p.capacity} students</Fact>
                            </dl>
                        </section>
                    </>
                )}
            </main>

            <Footer />
        </div>
    );
}