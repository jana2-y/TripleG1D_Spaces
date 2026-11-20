import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Trash2, CheckCircle2, CalendarDays, MapPin } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import ImageUpload from '../../components/ImageUpload';
import { Field, TextInput, SelectInput } from '../../components/AuthLayout';
import { useAsync } from '../../hooks/useAsync';
import { getCurrentUser } from '../../api/users';
import { getOperationsAnalytics } from '../../api/operations';
import { getEvents, createEvent, deleteEvent } from '../../api/events';
import { CAMPUSES } from '../../utils/campusCategories';
import '../../styles/account.css';
import '../../styles/coach.css';
import '../../styles/admin.css';

const EVENT_TYPES = [
    { value: 'SHOWCASE', label: 'Showcase' },
    { value: 'WORKSHOP', label: 'Workshop' },
    { value: 'MATCHDAY', label: 'Matchday' },
    { value: 'SOCIAL', label: 'Social event' },
    { value: 'OTHER', label: 'Other' },
];

const SPORTS = [
    { value: 'FOOTBALL', label: 'Football' },
    { value: 'BASKETBALL', label: 'Basketball' },
    { value: 'TENNIS_PADEL', label: 'Tennis & Padel' },
    { value: 'SWIMMING', label: 'Swimming' },
    { value: 'TABLE_TENNIS', label: 'Table tennis' },
    { value: 'OTHER', label: 'Other' },
];

// kind = 'EVENT' or 'TOURNAMENT'
export default function AddEvent({ kind = 'EVENT' }) {
    const navigate = useNavigate();
    const isTournament = kind === 'TOURNAMENT';
    const noun = isTournament ? 'Tournament' : 'Event';
    const options = isTournament ? SPORTS : EVENT_TYPES;

    const { data: user, loading: userLoading, error: userError, reload: reloadUser } = useAsync(getCurrentUser, null);
    const { data: ops, loading, error, reload } = useAsync(getOperationsAnalytics, null);
    const { data: allEvents, reload: reloadEvents } = useAsync(getEvents, []);

    const [image, setImage] = useState('');
    const [form, setForm] = useState({
        title: '', description: '', category: '', campus: 'GIU', venue: '',
        startDate: '', endDate: '', startTime: '', endTime: '', capacity: '',
    });
    const [busy, setBusy] = useState(false);
    const [deletingId, setDeletingId] = useState(null);
    const [notice, setNotice] = useState(null);
    const [formError, setFormError] = useState(null);

    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

    // suggestions for the location field: the facilities of the chosen campus
    const venues = (ops?.facilityHealthTracker ?? []).filter((f) => f.campus === form.campus);

    const existingList = useMemo(() => {
        return (allEvents ?? []).filter((ev) =>
            isTournament ? ev.category === 'TOURNAMENT' : ev.category !== 'TOURNAMENT'
        );
    }, [allEvents, isTournament]);

    const submit = async (e) => {
        e.preventDefault();
        setFormError(null);
        setNotice(null);

        if (!image) return setFormError('Please add a picture.');
        if (!form.category) return setFormError(isTournament ? 'Please choose a sport.' : 'Please choose a category.');
        if (form.endDate < form.startDate) return setFormError('The end date must be on or after the start date.');
        if (form.endDate === form.startDate && form.endTime <= form.startTime) {
            return setFormError('The end time must be after the start time.');
        }
        if (Number(form.capacity) < 1) return setFormError('Capacity must be at least 1.');

        const label = options.find((o) => o.value === form.category)?.label ?? '';

        setBusy(true);
        try {
            await createEvent({
                title: form.title.trim(),
                description: form.description.trim(),
                category: isTournament ? 'TOURNAMENT' : form.category,
                categoryLabel: isTournament ? `${label} Tournament` : label,
                campus: form.campus,
                venue: form.venue.trim(),
                date: form.startDate,
                endDate: form.endDate,
                startTime: form.startTime,
                endTime: form.endTime,
                capacity: Number(form.capacity),
                image,
            });
            navigate('/admin/home', { replace: true, state: { message: `${noun} "${form.title.trim()}" was published.` } });
        } catch (err) {
            setFormError(err.message);
            setBusy(false);
        }
    };

    const handleDelete = async (ev) => {
        setFormError(null);
        setNotice(null);
        setDeletingId(ev.id);
        try {
            await deleteEvent(ev.id);
            setNotice(`Removed "${ev.title}".`);
            reloadEvents();
        } catch (err) {
            setFormError(err.message);
        } finally {
            setDeletingId(null);
        }
    };

    const failed = userError || error;
    const retry = () => { reloadUser(); reload(); reloadEvents(); };

    return (
        <div className="acct adm">
            <Header user={user} homePath="/admin/home" />

            <main className="container acct__main">
                <div>
                    <h1 className="acct__title">Add {noun}</h1>
                    <p className="acct__sub">Fill in the details. Once you publish it, users will see it on the events page.</p>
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

                        <form className="adm-form" onSubmit={submit}>
                            <section className="coach-card">
                                <h2>Picture</h2>
                                <ImageUpload value={image} onChange={setImage} onError={setFormError} />
                            </section>

                            <section className="coach-card">
                                <h2>Details</h2>
                                <div className="coach-grid">
                                    <div className="coach-span">
                                        <Field label={`${noun} title`} htmlFor="e-title">
                                            <TextInput id="e-title" required value={form.title} onChange={set('title')} />
                                        </Field>
                                    </div>
                                    <div className="coach-span">
                                        <Field label="Description" htmlFor="e-desc">
                                            <textarea id="e-desc" className="auth-input coach-textarea" required rows={4}
                                                value={form.description} onChange={set('description')} />
                                        </Field>
                                    </div>

                                    <Field label={isTournament ? 'Sport' : 'Category'} htmlFor="e-cat">
                                        <SelectInput id="e-cat" value={form.category} onChange={set('category')}>
                                            <option value="">{isTournament ? 'Select a sport' : 'Select a category'}</option>
                                            {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                                        </SelectInput>
                                    </Field>

                                    <Field label="Capacity" htmlFor="e-cap">
                                        <TextInput id="e-cap" type="number" min="1" required value={form.capacity} onChange={set('capacity')} />
                                    </Field>
                                </div>
                            </section>

                            <section className="coach-card">
                                <h2>Location</h2>
                                <div className="coach-grid">
                                    <Field label="Campus" htmlFor="e-campus">
                                        <SelectInput id="e-campus" value={form.campus} onChange={set('campus')}>
                                            {CAMPUSES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                                        </SelectInput>
                                    </Field>

                                    <Field label="Exact location" htmlFor="e-venue">
                                        <TextInput id="e-venue" list="e-venue-list" required value={form.venue} onChange={set('venue')} />
                                        <datalist id="e-venue-list">
                                            {venues.map((v) => <option key={v.id} value={v.name} />)}
                                        </datalist>
                                    </Field>
                                </div>
                            </section>

                            <section className="coach-card">
                                <h2>Date &amp; time</h2>
                                <div className="coach-grid">
                                    <Field label="Start date" htmlFor="e-sd">
                                        <TextInput id="e-sd" type="date" required value={form.startDate} onChange={set('startDate')} />
                                    </Field>
                                    <Field label="End date" htmlFor="e-ed">
                                        <TextInput id="e-ed" type="date" required min={form.startDate || undefined}
                                            value={form.endDate} onChange={set('endDate')} />
                                    </Field>
                                    <Field label="Start time" htmlFor="e-st">
                                        <TextInput id="e-st" type="time" required value={form.startTime} onChange={set('startTime')} />
                                    </Field>
                                    <Field label="End time" htmlFor="e-et">
                                        <TextInput id="e-et" type="time" required value={form.endTime} onChange={set('endTime')} />
                                    </Field>
                                </div>
                            </section>

                            {formError && <p className="auth__error" role="alert">{formError}</p>}

                            <button type="submit" className="auth__submit coach-post" disabled={busy}>
                                {busy ? 'Publishing…' : `Publish ${noun.toLowerCase()}`}
                            </button>
                        </form>

                        {existingList.length > 0 && (
                            <section className="card" style={{ marginTop: '1.5rem' }}>
                                <h2 className="acct-card__title">Published {noun}s ({existingList.length})</h2>
                                <ul className="acct-list">
                                    {existingList.map((ev) => (
                                        <li key={ev.id} className="acct-row">
                                            <div className="acct-row__body">
                                                <strong>{ev.title} <span className="acct-chip">{ev.categoryLabel}</span></strong>
                                                <small>
                                                    <CalendarDays size={12} style={{ verticalAlign: '-1px' }} /> {ev.date} ({ev.startTime}–{ev.endTime}) · <MapPin size={12} style={{ verticalAlign: '-1px' }} /> {ev.campus} · {ev.venue} · {ev.registeredCount ?? 0}/{ev.capacity} registered
                                                </small>
                                            </div>
                                            <button
                                                type="button"
                                                className="btn btn--danger"
                                                disabled={deletingId === ev.id}
                                                onClick={() => handleDelete(ev)}
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        )}
                    </>
                )}
            </main>

            <Footer />
        </div>
    );
}
