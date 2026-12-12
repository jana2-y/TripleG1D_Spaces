import { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import ImageUpload from '../../components/ImageUpload';
import { Field, TextInput, SelectInput } from '../../components/AuthLayout';
import { DatePicker, TimePicker } from '../../components/CoachDateTimePickers';
import { useAsync } from '../../hooks/useAsync';
import { getCurrentUser } from '../../api/users';
import { createEvent } from '../../api/events';
import { CampusPicker } from '../../components/CampusCategoryPicker';
import { CAMPUS_SPORTS, CAMPUS_EVENT_LOCATIONS } from '../../utils/campusCategories';
import '../../styles/account.css';
import '../../styles/coach.css';
import '../../styles/admin.css';
import { notify } from '../../utils/notify';

const EVENT_TYPES = [
    { value: 'WORKSHOP', label: 'Workshop' },
    { value: 'SEMINAR', label: 'Seminar' },
    { value: 'CONFERENCE', label: 'Conference' },
    { value: 'SOCIAL', label: 'Social event' },
];

// kind = 'EVENT' or 'TOURNAMENT'
const BLANK_FORM = {
    title: '', description: '', category: '', campus: 'GIU', venue: '',
    startDate: '', endDate: '', startTime: '', endTime: '', capacity: '',
    isFree: false, studentCost: '', externalCost: '',
};

export default function AddEvent({ kind = 'EVENT' }) {
    const isTournament = kind === 'TOURNAMENT';
    const noun = isTournament ? 'Tournament' : 'Event';

    const { data: user, loading: userLoading, error: userError, reload: reloadUser } = useAsync(getCurrentUser, null);

    const [image, setImage] = useState('');
    const [form, setForm] = useState(BLANK_FORM);
    const [busy, setBusy] = useState(false);
    const [formError, setFormError] = useState(null);
    const [notice, setNotice] = useState(null);

    // the green message stays for a few seconds, then goes away
    useEffect(() => {
        if (!notice) return undefined;
        const t = setTimeout(() => setNotice(null), 5000);
        return () => clearTimeout(t);
    }, [notice]);

    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

    // tournaments: the sports of the chosen campus. events: the fixed event types
    const options = isTournament ? (CAMPUS_SPORTS[form.campus] ?? []) : EVENT_TYPES;
    // events: the exact locations of the chosen campus
    const locations = CAMPUS_EVENT_LOCATIONS[form.campus] ?? [];

    // changing the campus clears what depended on it
    const chooseCampus = (v) => setForm((f) => ({ ...f, campus: v, venue: '', category: isTournament ? '' : f.category }));

    // free: the cost fields are blocked and cleared
    const toggleFree = (e) => {
        const isFree = e.target.checked;
        setForm((f) => ({ ...f, isFree, ...(isFree ? { studentCost: '', externalCost: '' } : {}) }));
    };

    // local date (not UTC), so "today" matches the admin's calendar
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    // moving the start date past the end date clears the end date
    const chooseStart = (e) => {
        const v = e.target.value;
        setForm((f) => ({ ...f, startDate: v, endDate: f.endDate && f.endDate < v ? '' : f.endDate }));
    };

    const submit = async (e) => {
        e.preventDefault();

        if (!image) return setFormError('Please add a picture.');
        if (!form.category) return setFormError(isTournament ? 'Please choose a sport.' : 'Please choose a category.');
        if (!form.startDate || !form.endDate) return setFormError('Please choose the start and end dates.');
        if (!form.startTime || !form.endTime) return setFormError('Please choose the start and end times.');
        if (form.startDate < today) return setFormError('The start date cannot be in the past.');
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
            setFormError(null);
            notify({ kind: 'info', title: `${noun} added`, text: `${form.title.trim()} was added.`, to: noun === 'Tournament' ? '/admin/tournaments' : '/admin/events' });
            setNotice(`${noun} "${form.title.trim()}" was published.`);
            setForm((f) => ({ ...BLANK_FORM, campus: f.campus }));
            setImage('');
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch (err) {
            setFormError(err.message);
        } finally {
            setBusy(false);
        }
    };

    const failed = userError;
    const retry = () => { reloadUser(); };

    return (
        <div className="acct adm">
            <Header user={user} homePath="/admin/home" />

            <main className="container acct__main">
                <div>
                    <h1 className="acct__title">Add {noun}</h1>
                    <p className="acct__sub">Fill in the details. Once you publish it, users will see it on the events page.</p>
                </div>

                {notice && (
                    <p className="auth__notice" role="status" style={{ display: 'flex', alignItems: 'center', gap: '.45rem' }}>
                        <CheckCircle2 size={18} /> {notice}
                    </p>
                )}

                {userLoading || failed ? (
                    <PageStatus loading={userLoading} error={failed} onRetry={retry} />
                ) : (
                    <>
                        <CampusPicker campus={form.campus} onCampus={chooseCampus} />

                        <form className="adm-form adm-form--cols" onSubmit={submit}>
                            <section className="coach-card adm-fill">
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
                                        <SelectInput id="e-cat" required value={form.category} onChange={set('category')}>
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
                                    <div className="coach-span">
                                        <Field label="Exact location" htmlFor="e-venue">
                                            {isTournament ? (
                                                <TextInput id="e-venue" required value={form.venue} onChange={set('venue')} />
                                            ) : (
                                                <SelectInput id="e-venue" required value={form.venue} onChange={set('venue')}>
                                                    <option value="">Select a location</option>
                                                    {locations.map((l) => <option key={l} value={l}>{l}</option>)}
                                                </SelectInput>
                                            )}
                                        </Field>
                                    </div>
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

                            <section className="coach-card adm-form__wide">
                                <h2>Date &amp; time</h2>
                                <div className="coach-grid adm-grid4">
                                    <Field label="Start date" htmlFor="e-sd">
                                        <DatePicker id="e-sd" min={today} value={form.startDate} onChange={chooseStart} />
                                    </Field>
                                    <Field label="End date" htmlFor="e-ed">
                                        <DatePicker id="e-ed" min={form.startDate || today} value={form.endDate} onChange={set('endDate')} />
                                    </Field>
                                    <Field label="Start time" htmlFor="e-st">
                                        <TimePicker id="e-st" value={form.startTime} onChange={set('startTime')} />
                                    </Field>
                                    <Field label="End time" htmlFor="e-et">
                                        <TimePicker id="e-et" value={form.endTime} onChange={set('endTime')} />
                                    </Field>
                                </div>
                            </section>

                            <div className="adm-form__wide">
                                {formError && <p className="auth__error" role="alert">{formError}</p>}

                                <button type="submit" className="auth__submit coach-post" disabled={busy}>
                                    {busy ? 'Publishing…' : `Publish ${noun.toLowerCase()}`}
                                </button>
                            </div>
                        </form>
                    </>
                )}
            </main>

            <Footer />
        </div>
    );
}