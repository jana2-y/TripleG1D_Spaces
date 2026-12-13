import { useMemo, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Plus, Trash2, CalendarDays, MapPin, Activity } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import { useAsync } from '../../hooks/useAsync';
import { getCurrentUser } from '../../api/users';
import { getEvents, deleteEvent } from '../../api/events';
import { campusName } from '../../utils/campusCategories';
import { CampusPicker } from '../../components/CampusCategoryPicker';
import '../../styles/account.css';
import '../../styles/admin.css';
import { notify } from '../../utils/notify';

const STATUSES = [
    { value: 'ACTIVE', label: 'Active' },
    { value: 'COMPLETED', label: 'Completed' },
];

// an event is completed once its end date + end time has passed
const isCompleted = (ev, now) => {
    const end = new Date(`${ev.endDate || ev.date}T${ev.endTime || '23:59'}`);
    return !Number.isNaN(end.getTime()) && end < now;
};

// kind = 'EVENT' or 'TOURNAMENT'
export default function ManageEvents({ kind = 'EVENT' }) {
    const isTournament = kind === 'TOURNAMENT';
    const noun = isTournament ? 'Tournament' : 'Event';

    const { data: user, loading: userLoading, error: userError, reload: reloadUser } = useAsync(getCurrentUser, null);
    const { data: allEvents, loading, error, reload } = useAsync(getEvents, []);

    const [campus, setCampus] = useState(null);
    const [status, setStatus] = useState(null);
    const [deletingId, setDeletingId] = useState(null);
    const [notice, setNotice] = useState(null);
    const [actionError, setActionError] = useState(null);

    // the green / red message goes away by itself after 5 seconds
    useEffect(() => {
        if (!notice && !actionError) return undefined;
        const t = setTimeout(() => { setNotice(null); setActionError(null); }, 5000);
        return () => clearTimeout(t);
    }, [notice, actionError]);

    const now = new Date();

    // only events, or only tournaments
    const ofKind = useMemo(
        () => (allEvents ?? []).filter((ev) => (isTournament ? ev.category === 'TOURNAMENT' : ev.category !== 'TOURNAMENT')),
        [allEvents, isTournament]
    );

    const shown = useMemo(() => {
        const t = new Date();
        return ofKind
            .filter((ev) => !campus || ev.campus === campus)
            .filter((ev) => !status || (status === 'COMPLETED') === isCompleted(ev, t))
            .sort((a, b) => String(b.date).localeCompare(String(a.date)));
    }, [ofKind, campus, status]);

    const handleDelete = async (ev) => {
        if (!window.confirm(`Delete "${ev.title}"?`)) return;
        setNotice(null);
        setActionError(null);
        setDeletingId(ev.id);
        try {
            await deleteEvent(ev.id);
            setNotice(`Removed "${ev.title}".`);
            notify({ kind: 'warn', title: isTournament ? 'Tournament removed' : 'Event removed', text: `${ev.title} was removed.`, to: isTournament ? '/admin/tournaments' : '/admin/events' });
            reload();
        } catch (err) {
            setActionError(err.message);
        } finally {
            setDeletingId(null);
        }
    };

    const costText = (ev) => {
        if (ev.isFree) return 'Free';
        if (ev.studentPrice == null && ev.externalPrice == null) return null;
        return `Students/Staff EGP ${Number(ev.studentPrice ?? 0).toFixed(0)} · External EGP ${Number(ev.externalPrice ?? 0).toFixed(0)}`;
    };

    const failed = userError || error;
    const retry = () => { reloadUser(); reload(); };

    return (
        <div className="acct adm">
            <Header user={user} homePath="/admin/home" />

            <main className="container acct__main">
                <div className="adm-head">
                    <div>
                        <h1 className="acct__title">Manage {noun}s</h1>
                        <p className="acct__sub">Every {noun.toLowerCase()} you created. Filter by campus and by active or completed.</p>
                    </div>
                    <Link to={isTournament ? '/admin/tournaments/new' : '/admin/events/new'} className="btn btn--maroon">
                        <Plus size={16} /> Add {noun}
                    </Link>
                </div>

                {userLoading || loading || failed ? (
                    <PageStatus loading={userLoading || loading} error={failed} onRetry={retry} />
                ) : (
                    <>
                        {notice && (
                            <p className="auth__notice" role="status" style={{ display: 'flex', alignItems: 'center', gap: '.45rem' }}>
                                <CheckCircle2 size={18} /> {notice}
                            </p>
                        )}
                        {actionError && <p className="auth__error" role="alert">{actionError}</p>}

                        <div className="adm-pickers">
                            <CampusPicker
                                campus={campus}
                                onCampus={(v) => setCampus((prev) => (prev === v ? null : v))}
                            />

                            <h2 className="bk-section"><Activity size={20} strokeWidth={1.8} /> Select Status</h2>
                            <div className="bk-campus" role="tablist" aria-label="Status">
                                {STATUSES.map((t) => (
                                    <button
                                        key={t.value}
                                        type="button"
                                        role="tab"
                                        aria-selected={status === t.value}
                                        className={`bk-campus__pill${status === t.value ? ' bk-campus__pill--on' : ''}`}
                                        onClick={() => setStatus((prev) => (prev === t.value ? null : t.value))}
                                    >
                                        {t.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <section className="card">
                            <h2 className="acct-card__title">{noun}s ({shown.length})</h2>
                            {shown.length === 0 ? (
                                <div className="acct-empty"><p>No {noun.toLowerCase()}s match these filters.</p></div>
                            ) : (
                                <ul className="acct-list">
                                    {shown.map((ev) => {
                                        const done = isCompleted(ev, now);
                                        const cost = costText(ev);
                                        return (
                                            <li key={ev.id} className="acct-row">
                                                <div className="acct-row__body">
                                                    <strong>
                                                        {ev.title} <span className="acct-chip">{ev.categoryLabel}</span>{' '}
                                                        <span className={`adm-state${done ? '' : ' adm-state--open'}`}>{done ? 'Completed' : 'Active'}</span>
                                                    </strong>
                                                    <small>
                                                        <CalendarDays size={12} style={{ verticalAlign: '-1px' }} /> {ev.date}
                                                        {ev.endDate && ev.endDate !== ev.date ? ` → ${ev.endDate}` : ''} ({ev.startTime}–{ev.endTime}) · <MapPin size={12} style={{ verticalAlign: '-1px' }} /> {campusName(ev.campus)} · {ev.venue}
                                                    </small>
                                                    <small>
                                                        {ev.registeredCount ?? 0}/{ev.capacity} registered{cost ? ` · ${cost}` : ''}
                                                    </small>
                                                </div>
                                                <button
                                                    type="button"
                                                    className="btn btn--danger"
                                                    aria-label={`Delete ${ev.title}`}
                                                    disabled={deletingId === ev.id}
                                                    onClick={() => handleDelete(ev)}
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </section>
                    </>
                )}
            </main>

            <Footer />
        </div>
    );
}