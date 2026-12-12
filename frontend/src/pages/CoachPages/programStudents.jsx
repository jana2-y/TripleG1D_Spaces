import { useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Mail, Phone } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import { useAsync } from '../../hooks/useAsync';
import { getMyPrograms, getProgramStudents } from '../../api/programs';
import { initials } from '../../utils/programs';
import '../../styles/coach.css';

export default function ProgramStudents() {
    const { id } = useParams();

    // useCallback keeps the function stable so useAsync does not reload in a loop
    const loadStudents = useCallback(() => getProgramStudents(id), [id]);
    const { data: students, loading, error, reload } = useAsync(loadStudents, []);
    const { data: programs } = useAsync(getMyPrograms, []);
    const p = programs?.find((x) => String(x.id) === String(id));

    return (
        <div className="coach de">
            <Header homePath="/coach/home" />

            <main className="container coach__main">
                <Link to={`/coach/programs/${id}`} className="coach__back"><ArrowLeft size={16} /> Back to program</Link>

                <header className="coach__head">
                    <h1>Enrolled students</h1>
                    <p>
                        {p ? `${p.title} · ` : ''}
                        {students.length}{p ? ` / ${p.capacity}` : ''} {students.length === 1 ? 'student' : 'students'}
                    </p>
                </header>

                {loading || error ? (
                    <PageStatus loading={loading} error={error} onRetry={reload} />
                ) : students.length === 0 ? (
                    <div className="upcoming__empty">
                        <p>No students have enrolled in this program yet.</p>
                    </div>
                ) : (
                    <ul className="stu-list">
                        {students.map((s) => {
                            const name = s.fullName || s.name || 'Student';
                            return (
                                <li key={s.id ?? s.email} className="stu">
                                    <span className="stu__avatar" aria-hidden="true">{initials(name)}</span>
                                    <strong className="stu__name">{name}</strong>
                                    <a className="stu__line" href={`tel:${s.phone}`}><Phone size={15} /> {s.phone || '-'}</a>
                                    <a className="stu__line" href={`mailto:${s.email}`}><Mail size={15} /> {s.email || '-'}</a>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </main>

            <Footer />
        </div>
    );
}