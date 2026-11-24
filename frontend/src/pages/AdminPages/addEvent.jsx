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
import { getEvents, createEvent, deleteEvent } from '../../api/events';
import { CampusPicker } from '../../components/CampusCategoryPicker';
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

// exact locations an event can take place in
const EVENT_LOCATIONS = ['Panorama', 'M.0.31', 'M.014', 'S.017'];

// kind = 'EVENT' or 'TOURNAMENT'
export default function AddEvent({ kind = 'EVENT' }) {
    const navigate = useNavigate();
    const isTournament = kind === 'TOURNAMENT';
    const noun = isTournament ? 'Tournament' : 'Event';
    const options = isTournament ? SPORTS : EVENT_TYPES;

    const { data: user, loading: userLoading, error: userError, reload: reloadUser } = useAsync(getCurrentUser, null);
    const { data: allEvents, reload: reloadEvents } = useAsync(getEvents, []);

    const [image, setImage] = useState('');
    const [form, setForm] = useState({
        title: '', description: '', category: '', campus: 'GIU', venue: '',
        startDate: '', endDate: '', startTime: '', endTime: '', capacity: '',
        isFree: false, studentCost: '', externalCost: '',
    });
    const [busy, setBusy] = useState(false);
    const [deletingId, setDeletingId] = useState(null);
    const [notice, setNotice] = useState(null);
    const [formError, setFormError] = useState(null);

    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

    // free events: the cost fields are blocked and cleared
    const toggleFree = (e) => {
        const isFree = e.target.checked;
        setForm((f) => ({ ...f, isFree, ...(isFree ? { studentCost: '', externalCost: '' } : {}) }));
    };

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

        const studentCost = form.isFree ? 0 : Number(form.studentCost);
        const externalCost = form.isFree ? 0 : Number(form.externalCost);
        if (!form.isFree) {
            if (!(studentCost >= 0) || !(externalCost >= 0)) return setFormError('The cost cannot be negative.');
            if (studentCost === 0 && externalCost === 0) {
                return setFormError(`Enter a cost, or tick "This ${noun.toLowerCase()} is free".`);
            }
        }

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
                isFree: form.isFree,
                studentPrice: studentCost,
                staffPrice: studentCost,
                externalPrice: externalCost,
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

    const failed = userError;
    const retry = () => { reloadUser(); reloadEvents(); };

    return (
        <div className="acct adm">
            <Header user={user} homePath="/admin/home" />

            <main className="container acct__main">
                <div>
                    <h1 className="acct__title">Add {noun}</h1>
                    <p className="acct__sub">Fill in the details. Once you publish it, users will see it on the events page.</p>
                </div>

                {userLoading || failed ? (
                    <PageStatus loading={userLoading} error={failed} onRetry={retry} />
                ) : (
                    <>
                        {notice && (
                            <p className="auth__notice" role="status" style={{ display: 'flex', alignItems: 'center', gap: '.45rem' }}>
                                <CheckCircle2 size={18} /> {notice}
                            </p>
                        )}

                        <CampusPicker
                            campus={form.campus}
                            onCampus={(v) => setForm((f) => ({ ...f, campus: v }))}
                        />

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
                                    <Field label="Exact location" htmlFor="e-venue">
                                        {isTournament ? (
                                            <TextInput id="e-venue" required value={form.venue} onChange={set('venue')} />
                                        ) : (
                                            <SelectInput id="e-venue" required value={form.venue} onChange={set('venue')}>
                                                <option value="">Select a location</option>
                                                {EVENT_LOCATIONS.map((l) => <option key={l} value={l}>{l}</option>)}
                                            </SelectInput>
                                        )}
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

                            <section className="coach-card">
                                <h2>Cost (EGP)</h2>
                                <label style={{ display: 'flex', alignItems: 'center', gap: '.55rem', fontWeight: 600, marginBottom: '1rem', cursor: 'pointer' }}>
                                    <input type="checkbox" checked={form.isFree} onChange={toggleFree} />
                                    This {noun.toLowerCase()} is free
                                </label>
                                <div className="coach-grid">
                                    <Field label="Cost per student & staff" htmlFor="e-cost-s">
                                        <TextInput id="e-cost-s" type="number" min="0" step="0.01"
                                            required={!form.isFree} disabled={form.isFree}
                                            value={form.studentCost} onChange={set('studentCost')} />
                                    </Field>
                                    <Field label="Cost per external user" htmlFor="e-cost-x">
                                        <TextInput id="e-cost-x" type="number" min="0" step="0.01"
                                            required={!form.isFree} disabled={form.isFree}
                                            value={form.externalCost} onChange={set('externalCost')} />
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