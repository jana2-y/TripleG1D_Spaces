import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, CalendarDays, Clock, Users, ArrowRight } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import { useAsync } from '../../hooks/useAsync';
import { getMyPrograms } from '../../api/programs';
import { fmtDate, money, enrolledOf, isCompleted } from '../../utils/programs';
import '../../styles/coach.css';

const UNIVERSITY_FILTERS = [
    { value: 'ALL', label: 'All universities' },
    { value: 'GIU', label: 'GIU' },
    { value: 'GUC', label: 'GUC' },
    { value: 'BERLIN', label: 'GIU Berlin' },
    { value: 'ULM', label: 'ULM Research Center' },
];

const STATUS_FILTERS = [
    { value: 'ALL', label: 'All programs' },
    { value: 'ACTIVE', label: 'Active' },
    { value: 'COMPLETED', label: 'Completed' },
];

function FilterRow({ label, options, value, onChange, counts }) {
    return (
        <div className="prog-filter">
            <span className="prog-filter__label">{label}</span>
            <div className="prog-filter__chips" role="group" aria-label={label}>
                {options.map((o) => (
                    <button
                        key={o.value}
                        type="button"
                        className={`fchip${value === o.value ? ' fchip--on' : ''}`}
                        aria-pressed={value === o.value}
                        onClick={() => onChange(o.value)}
                    >
                        {o.label}
                        <span className="fchip__count">{counts[o.value] ?? 0}</span>
                    </button>
                ))}
            </div>
        </div>
    );
}

function ProgramRow({ p }) {
    const done = isCompleted(p);
    return (
        <article className="prog-row">
            <div className="prog-row__img" style={p.image ? { backgroundImage: `url(${p.image})` } : undefined} />

            <div className="prog-row__body">
                <h3 className="prog-row__title">{p.title}</h3>
                <div className="prog-row__tags">
                    <span className={`prog-status${done ? ' prog-status--done' : ''}`}>{done ? 'Completed' : 'Active'}</span>
                    {p.categoryLabel && <span className="prog-tag">{p.categoryLabel}</span>}
                </div>
                <ul className="prog-row__meta">
                    <li><CalendarDays size={15} /> {fmtDate(p.startDate)} - {fmtDate(p.endDate)}</li>
                    <li><Clock size={15} /> {p.days.join(', ')} · {p.startTime} - {p.endTime}</li>
                    <li><Users size={15} /> {enrolledOf(p)}/{p.capacity} students</li>
                </ul>
            </div>

            <div className="prog-row__side">
                <div className="prog-row__prices">
                    <span><small>Student &amp; staff</small><strong>{money(p.cost)}</strong></span>
                    {p.externalCost != null && p.externalCost !== '' && (
                        <span><small>External</small><strong>{money(p.externalCost)}</strong></span>
                    )}
                </div>
                <Link to={`/coach/programs/${p.id}`} className="prog-btn">
                    Details <ArrowRight size={16} />
                </Link>
            </div>
        </article>
    );
}

export default function MyPrograms() {
    const { data: programs, loading, error, reload } = useAsync(getMyPrograms, []);
    const [uni, setUni] = useState('ALL');
    const [status, setStatus] = useState('ALL');

    const all = programs || [];

    // university counts use every program; status counts follow the chosen university
    const uniCounts = { ALL: all.length };
    all.forEach((p) => { uniCounts[p.university] = (uniCounts[p.university] || 0) + 1; });

    const inUni = uni === 'ALL' ? all : all.filter((p) => p.university === uni);
    const statusCounts = {
        ALL: inUni.length,
        ACTIVE: inUni.filter((p) => !isCompleted(p)).length,
        COMPLETED: inUni.filter(isCompleted).length,
    };

    const shown = inUni.filter((p) =>
        status === 'ALL' ? true : status === 'COMPLETED' ? isCompleted(p) : !isCompleted(p));

    return (
        <div className="coach de">
            <Header homePath="/coach/home" />

            <main className="container coach__main coach__main--wide">
                <header className="coach__head coach__head--row">
                    <div>
                        <h1>My programs</h1>
                        <p>A quick look at each program. Press Details to see everything and the enrolled students.</p>
                    </div>
                    <Link to="/coach/programs/new" className="btn btn--maroon coach-hero__btn">
                        <Plus size={18} strokeWidth={2} /> Add program
                    </Link>
                </header>

                {!loading && !error && all.length > 0 && (
                    <section className="prog-filters" aria-label="Filter programs">
                        <FilterRow label="University" options={UNIVERSITY_FILTERS} value={uni} onChange={setUni} counts={uniCounts} />
                        <FilterRow label="Status" options={STATUS_FILTERS} value={status} onChange={setStatus} counts={statusCounts} />
                    </section>
                )}

                {loading || error ? (
                    <PageStatus loading={loading} error={error} onRetry={reload} />
                ) : all.length === 0 ? (
                    <div className="upcoming__empty">
                        <p>You have not posted any programs yet.</p>
                        <Link to="/coach/programs/new" className="btn btn--maroon">Add your first program</Link>
                    </div>
                ) : shown.length === 0 ? (
                    <div className="upcoming__empty">
                        <p>No programs match these filters.</p>
                        <button type="button" className="btn btn--maroon" onClick={() => { setUni('ALL'); setStatus('ALL'); }}>
                            Clear filters
                        </button>
                    </div>
                ) : (
                    <div className="prog-list">
                        {shown.map((p) => <ProgramRow key={p.id} p={p} />)}
                    </div>
                )}
            </main>

            <Footer />
        </div>
    );
}