import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, ImagePlus, X } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import { Field, TextInput, SelectInput } from '../../components/AuthLayout';
import { createProgram } from '../../api/programs';
import '../../styles/coach.css';

const CATEGORIES = [
    { value: 'FOOTBALL', label: 'Football' },
    { value: 'BASKETBALL', label: 'Basketball' },
    { value: 'TENNIS_PADEL', label: 'Tennis & Padel' },
    { value: 'SWIMMING', label: 'Swimming' },
    { value: 'FITNESS', label: 'Fitness' },
    { value: 'MARTIAL_ARTS', label: 'Martial arts' },
    { value: 'OTHER', label: 'Other' },
];

const UNIVERSITIES = [
    { value: 'GIU', label: 'GIU' },
    { value: 'GUC', label: 'GUC' },
    { value: 'BERLIN', label: 'GIU Berlin' },
];

const WHERE = [
    { value: 'BUILDING', label: 'Building' },
    { value: 'COURT', label: 'Court' },
    { value: 'PITCH', label: 'Pitch' },
    { value: 'HALL', label: 'Sports hall' },
];

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const labelOf = (list, value) => list.find((x) => x.value === value)?.label ?? '';

// shrink the picture so it can be stored easily
const fileToDataUrl = (file, max = 1000) =>
    new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = reject;
        reader.onload = () => {
            const img = new Image();
            img.onerror = reject;
            img.onload = () => {
                const scale = Math.min(1, max / Math.max(img.width, img.height));
                const canvas = document.createElement('canvas');
                canvas.width = Math.round(img.width * scale);
                canvas.height = Math.round(img.height * scale);
                canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL('image/jpeg', 0.82));
            };
            img.src = reader.result;
        };
        reader.readAsDataURL(file);
    });

export default function AddProgram() {
    const navigate = useNavigate();
    const [image, setImage] = useState('');
    const [form, setForm] = useState({
        title: '', description: '', category: '',
        sessions: '', capacity: '',
        startDate: '', endDate: '',
        days: [], startTime: '', endTime: '',
        university: '', where: '', floor: '', room: '',
        cost: '',
    });
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);

    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
    const isBuilding = form.where === 'BUILDING';

    const toggleDay = (d) =>
        setForm((f) => ({
            ...f,
            days: f.days.includes(d) ? f.days.filter((x) => x !== d) : DAYS.filter((x) => x === d || f.days.includes(x)),
        }));

    const pickImage = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) return setError('Please choose an image file.');
        try {
            setImage(await fileToDataUrl(file));
            setError(null);
        } catch {
            setError('Could not read that image. Try another one.');
        }
    };

    const submit = async (e) => {
        e.preventDefault();
        setError(null);

        if (!image) return setError('Please add a program picture.');
        if (!form.category) return setError('Please choose a category.');
        if (!form.university) return setError('Please choose a university.');
        if (!form.where) return setError('Please choose where the program takes place.');
        if (form.days.length === 0) return setError('Please choose at least one day.');
        if (form.endDate < form.startDate) return setError('The end date must be after the start date.');
        if (form.endTime <= form.startTime) return setError('The end time must be after the start time.');
        if (Number(form.sessions) < 1) return setError('Sessions must be at least 1.');
        if (Number(form.capacity) < 1) return setError('Capacity must be at least 1.');
        if (Number(form.cost) < 0) return setError('Cost cannot be negative.');

        setBusy(true);
        try {
            await createProgram({
                image,
                title: form.title.trim(),
                description: form.description.trim(),
                category: form.category,
                categoryLabel: labelOf(CATEGORIES, form.category),
                sessions: Number(form.sessions),
                capacity: Number(form.capacity),
                startDate: form.startDate,
                endDate: form.endDate,
                daysPerWeek: form.days.length,
                days: form.days,
                startTime: form.startTime,
                endTime: form.endTime,
                university: form.university,
                where: form.where,
                whereLabel: labelOf(WHERE, form.where),
                floor: isBuilding ? form.floor.trim() : '',
                room: isBuilding ? form.room.trim() : '',
                cost: Number(form.cost),
            });
            navigate('/coach/home', { replace: true, state: { message: 'Program posted successfully.' } });
        } catch (err) {
            setError(err.message);
            setBusy(false);
        }
    };

    return (
        <div className="coach">
            <Header homePath="/coach/home" />

            <main className="container coach__main">
                <Link to="/coach/home" className="coach__back"><ArrowLeft size={16} /> Back to home</Link>

                <header className="coach__head">
                    <h1>Add a program</h1>
                    <p>Fill in the details. Once you post it, students will see it on the programs page.</p>
                </header>

                <form className="coach-form" onSubmit={submit}>
                    {/* ----- picture ----- */}
                    <section className="coach-card">
                        <h2>Program picture</h2>
                        {image ? (
                            <div className="coach-upload coach-upload--filled" style={{ backgroundImage: `url(${image})` }}>
                                <button type="button" className="coach-upload__remove" onClick={() => setImage('')} aria-label="Remove picture">
                                    <X size={16} />
                                </button>
                            </div>
                        ) : (
                            <label className="coach-upload">
                                <ImagePlus size={30} strokeWidth={1.6} />
                                <strong>Click to upload a picture</strong>
                                <span>JPG or PNG</span>
                                <input type="file" accept="image/*" onChange={pickImage} hidden />
                            </label>
                        )}
                    </section>

                    {/* ----- basics ----- */}
                    <section className="coach-card">
                        <h2>Basics</h2>
                        <div className="coach-grid">
                            <div className="coach-span">
                                <Field label="Program title" htmlFor="p-title">
                                    <TextInput id="p-title" required value={form.title} onChange={set('title')} />
                                </Field>
                            </div>

                            <div className="coach-span">
                                <Field label="Description" htmlFor="p-desc">
                                    <textarea id="p-desc" className="auth-input coach-textarea" required rows={4}
                                        value={form.description} onChange={set('description')} />
                                </Field>
                            </div>

                            <Field label="Category" htmlFor="p-cat">
                                <SelectInput id="p-cat" value={form.category} onChange={set('category')}>
                                    <option value="">Select a category</option>
                                    {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                                </SelectInput>
                            </Field>

                            <Field label="Cost (EGP)" htmlFor="p-cost">
                                <TextInput id="p-cost" type="number" min="0" step="0.01" required
                                    value={form.cost} onChange={set('cost')} />
                            </Field>

                            <Field label="Number of sessions" htmlFor="p-sessions">
                                <TextInput id="p-sessions" type="number" min="1" required
                                    value={form.sessions} onChange={set('sessions')} />
                            </Field>

                            <Field label="Capacity (students)" htmlFor="p-cap">
                                <TextInput id="p-cap" type="number" min="1" required
                                    value={form.capacity} onChange={set('capacity')} />
                            </Field>
                        </div>
                    </section>

                    {/* ----- schedule ----- */}
                    <section className="coach-card">
                        <h2>Schedule</h2>
                        <div className="coach-grid">
                            <Field label="Start date" htmlFor="p-start">
                                <TextInput id="p-start" type="date" required value={form.startDate} onChange={set('startDate')} />
                            </Field>

                            <Field label="End date" htmlFor="p-end">
                                <TextInput id="p-end" type="date" required min={form.startDate || undefined}
                                    value={form.endDate} onChange={set('endDate')} />
                            </Field>

                            <div className="coach-span">
                                <div className="auth-field">
                                    <label>
                                        Days of the week
                                        <span className="coach-hint"> · {form.days.length} {form.days.length === 1 ? 'day' : 'days'} per week</span>
                                    </label>
                                    <div className="day-chips">
                                        {DAYS.map((d) => (
                                            <button
                                                key={d}
                                                type="button"
                                                className={`day-chip${form.days.includes(d) ? ' day-chip--on' : ''}`}
                                                aria-pressed={form.days.includes(d)}
                                                onClick={() => toggleDay(d)}
                                            >
                                                {d}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            <Field label="Start time" htmlFor="p-st">
                                <TextInput id="p-st" type="time" required value={form.startTime} onChange={set('startTime')} />
                            </Field>

                            <Field label="End time" htmlFor="p-et">
                                <TextInput id="p-et" type="time" required value={form.endTime} onChange={set('endTime')} />
                            </Field>
                        </div>
                    </section>

                    {/* ----- location ----- */}
                    <section className="coach-card">
                        <h2>Location</h2>
                        <div className="coach-grid">
                            <Field label="University" htmlFor="p-uni">
                                <SelectInput id="p-uni" value={form.university} onChange={set('university')}>
                                    <option value="">Select a university</option>
                                    {UNIVERSITIES.map((u) => <option key={u.value} value={u.value}>{u.label}</option>)}
                                </SelectInput>
                            </Field>

                            <Field label="Where" htmlFor="p-where">
                                <SelectInput
                                    id="p-where"
                                    value={form.where}
                                    onChange={(e) => setForm((f) => ({ ...f, where: e.target.value, floor: '', room: '' }))}
                                >
                                    <option value="">Select a place</option>
                                    {WHERE.map((w) => <option key={w.value} value={w.value}>{w.label}</option>)}
                                </SelectInput>
                            </Field>

                            {isBuilding && (
                                <Field label="Floor" htmlFor="p-floor">
                                    <TextInput id="p-floor" required value={form.floor}
                                        onChange={(e) => setForm((f) => ({ ...f, floor: e.target.value, room: e.target.value ? f.room : '' }))} />
                                </Field>
                            )}

                            {isBuilding && form.floor.trim() && (
                                <Field label="Room" htmlFor="p-room">
                                    <TextInput id="p-room" required value={form.room} onChange={set('room')} />
                                </Field>
                            )}
                        </div>
                    </section>

                    {error && <p className="auth__error" role="alert">{error}</p>}

                    <button type="submit" className="auth__submit coach-post" disabled={busy}>
                        {busy ? 'Posting…' : 'Post program'}
                    </button>
                </form>
            </main>

            <Footer />
        </div>
    );
}