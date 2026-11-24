import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ImagePlus, X } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import { Field, TextInput, SelectInput } from '../../components/AuthLayout';
import { createProgram } from '../../api/programs';
import '../../styles/coach.css';

const UNIVERSITIES = [
    { value: 'GIU', label: 'GIU' },
    { value: 'GUC', label: 'GUC' },
    { value: 'BERLIN', label: 'GIU Berlin' },
    { value: 'ULM', label: 'ULM Research Center' },
];

/* ---------------- location data ---------------- */

const CATEGORY_LIST = [
    { value: 'SPORT', label: 'Sport facilities' },
    { value: 'TUTORIAL', label: 'Tutorial rooms and labs' },
    { value: 'LABS', label: 'Laboratories' },
    { value: 'LECTURE', label: 'Lecture and exam halls' },
    { value: 'EVENT', label: 'Event halls' },
    { value: 'WORKSPACES', label: 'Work spaces' },
    { value: 'THEATER', label: 'Theater and music studio' },
    { value: 'TABLE_TENNIS', label: 'Table tennis area' },
    { value: 'WORKSHOP', label: 'Workshop' },
];

const cats = (...values) => values.map((v) => CATEGORY_LIST.find((c) => c.value === v));

// which categories each university has
const UNI_CATEGORIES = {
    GIU: cats('SPORT', 'TUTORIAL', 'LABS', 'LECTURE', 'EVENT', 'WORKSPACES'),
    GUC: cats('SPORT', 'TUTORIAL', 'LABS', 'LECTURE', 'EVENT', 'WORKSPACES', 'THEATER'),
    BERLIN: cats('TABLE_TENNIS', 'TUTORIAL', 'LECTURE', 'EVENT', 'WORKSPACES'),
    ULM: cats('WORKSHOP'),
};

const COURTS = [
    { value: 'PADDLE', label: 'Paddle' },
    { value: 'TENNIS', label: 'Tennis' },
    { value: 'BASKETBALL', label: 'Basketball' },
    { value: 'VOLLEYBALL', label: 'Volleyball' },
    { value: 'FOOTBALL', label: 'Football' },
    { value: 'GYM', label: 'Gym' },
    { value: 'SWIMMING', label: 'Swimming' },
];

const BUILDINGS = ['A', 'M', 'S', 'U', 'I', 'C'].map((b) => ({ value: `BUILDING_${b}`, label: `Building ${b}` }));

const ALL_FLOORS = [
    { value: 'BASEMENT', label: 'Basement' },
    { value: 'F1', label: '1st floor' },
    { value: 'F2', label: '2nd floor' },
    { value: 'F3', label: '3rd floor' },
    { value: 'F4', label: '4th floor' },
    { value: 'F5', label: '5th floor' },
];

const UPPER_FLOORS = ALL_FLOORS.filter((f) => f.value === 'F4' || f.value === 'F5');

// 5 rooms for now, until the real rooms are decided
const ROOMS = [1, 2, 3, 4, 5].map((n) => ({ value: `R${n}`, label: `Room ${n}` }));

const BUILDING_FLOW = { label: 'Building', placeholder: 'Select a building', options: BUILDINGS, floors: () => ALL_FLOORS };

// what comes after each category:
//   label / options  -> the second dropdown
//   floors(place)    -> list of floors for that choice, or null when there is no floor/room step
const CATEGORY_FLOW = {
    SPORT: { label: 'Court', placeholder: 'Select a court', options: COURTS, floors: () => null },
    TUTORIAL: BUILDING_FLOW,
    LABS: BUILDING_FLOW,
    LECTURE: BUILDING_FLOW,
    EVENT: {
        label: 'Location',
        placeholder: 'Select a location',
        options: [
            { value: 'PANORAMA', label: 'Panorama' },
            { value: 'BUILDING_A_EVENT', label: 'Building A event hall' },
        ],
        floors: () => null,
    },
    WORKSPACES: {
        label: 'Location',
        placeholder: 'Select a location',
        options: [
            { value: 'PANORAMA', label: 'Panorama' },
            { value: 'LIBRARY', label: 'Library' },
            { value: 'BUILDING_A', label: 'Building A' },
        ],
        floors: (place) => (place === 'BUILDING_A' ? UPPER_FLOORS : null),
    },
    // THEATER, TABLE_TENNIS and WORKSHOP have nothing after the category
};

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

// a labelled dropdown with a placeholder option
function Pick({ id, label, placeholder, value, onChange, options }) {
    return (
        <Field label={label} htmlFor={id}>
            <SelectInput id={id} value={value} onChange={onChange}>
                <option value="">{placeholder}</option>
                {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </SelectInput>
        </Field>
    );
}

export default function AddProgram() {
    const navigate = useNavigate();
    const [image, setImage] = useState('');
    const [form, setForm] = useState({
        title: '', description: '',
        sessions: '', capacity: '',
        startDate: '', endDate: '',
        days: [], startTime: '', endTime: '',
        university: '', category: '', place: '', floor: '', room: '',
        cost: '', externalCost: '',
    });
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);

    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

    // every choice clears the choices that come after it
    const setUniversity = (e) => setForm((f) => ({ ...f, university: e.target.value, category: '', place: '', floor: '', room: '' }));
    const setCategory = (e) => setForm((f) => ({ ...f, category: e.target.value, place: '', floor: '', room: '' }));
    const setPlace = (e) => setForm((f) => ({ ...f, place: e.target.value, floor: '', room: '' }));
    const setFloor = (e) => setForm((f) => ({ ...f, floor: e.target.value, room: '' }));

    const categories = UNI_CATEGORIES[form.university] ?? [];
    const flow = CATEGORY_FLOW[form.category];
    const floors = flow && form.place ? flow.floors(form.place) : null;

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
        if (!form.university) return setError('Please choose a university.');
        if (!form.category) return setError('Please choose a category.');
        if (flow && !form.place) return setError(`Please choose a ${flow.label.toLowerCase()}.`);
        if (floors && !form.floor) return setError('Please choose a floor.');
        if (floors && !form.room) return setError('Please choose a room.');
        if (form.days.length === 0) return setError('Please choose at least one day.');
        if (form.endDate < form.startDate) return setError('The end date must be after the start date.');
        if (form.endTime <= form.startTime) return setError('The end time must be after the start time.');
        if (Number(form.sessions) < 1) return setError('Sessions must be at least 1.');
        if (Number(form.capacity) < 1) return setError('Capacity must be at least 1.');
        if (Number(form.cost) < 0) return setError('The student and staff cost cannot be negative.');
        if (Number(form.externalCost) < 0) return setError('The external user cost cannot be negative.');

        const categoryLabel = labelOf(CATEGORY_LIST, form.category);
        const placeLabel = flow ? labelOf(flow.options, form.place) : '';
        // text shown as the location on the schedule / details pages
        const whereLabel = !flow ? categoryLabel : form.category === 'SPORT' ? `${placeLabel} court` : placeLabel;

        setBusy(true);
        try {
            await createProgram({
                image,
                title: form.title.trim(),
                description: form.description.trim(),
                sessions: Number(form.sessions),
                capacity: Number(form.capacity),
                startDate: form.startDate,
                endDate: form.endDate,
                daysPerWeek: form.days.length,
                days: form.days,
                startTime: form.startTime,
                endTime: form.endTime,
                university: form.university,
                category: form.category,
                categoryLabel,
                where: form.place || form.category,
                whereLabel,
                floor: floors ? labelOf(floors, form.floor) : '',
                room: floors ? labelOf(ROOMS, form.room) : '',
                cost: Number(form.cost),
                externalCost: Number(form.externalCost),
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

                    {/* ----- location ----- */}
                    <section className="coach-card">
                        <h2>Location</h2>
                        <div className="coach-grid">
                            <Pick
                                id="p-uni" label="University" placeholder="Select a university"
                                value={form.university} onChange={setUniversity} options={UNIVERSITIES}
                            />

                            {form.university && (
                                <Pick
                                    id="p-cat" label="Category" placeholder="Select a category"
                                    value={form.category} onChange={setCategory} options={categories}
                                />
                            )}

                            {flow && (
                                <Pick
                                    id="p-place" label={flow.label} placeholder={flow.placeholder}
                                    value={form.place} onChange={setPlace} options={flow.options}
                                />
                            )}

                            {floors && (
                                <Pick
                                    id="p-floor" label="Floor" placeholder="Select a floor"
                                    value={form.floor} onChange={setFloor} options={floors}
                                />
                            )}

                            {floors && form.floor && (
                                <Pick
                                    id="p-room" label="Room" placeholder="Select a room"
                                    value={form.room} onChange={set('room')} options={ROOMS}
                                />
                            )}
                        </div>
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

                            <Field label="Cost for student and staff (EGP)" htmlFor="p-cost">
                                <TextInput id="p-cost" type="number" min="0" step="0.01" required
                                    value={form.cost} onChange={set('cost')} />
                            </Field>

                            <Field label="Cost for external user (EGP)" htmlFor="p-ext-cost">
                                <TextInput id="p-ext-cost" type="number" min="0" step="0.01" required
                                    value={form.externalCost} onChange={set('externalCost')} />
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