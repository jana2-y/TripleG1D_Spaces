import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, SlidersHorizontal } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import CampusCategoryPicker from '../../components/CampusCategoryPicker';
import ImageUpload from '../../components/ImageUpload';
import { Field, TextInput, SelectInput } from '../../components/AuthLayout';
import { useAsync } from '../../hooks/useAsync';
import { getCurrentUser } from '../../api/users';
import { createFacility } from '../../api/operations';
import { CAMPUS_CATEGORIES, CATEGORY, campusName } from '../../utils/campusCategories';
import '../../styles/account.css';
import '../../styles/coach.css';
import '../../styles/admin.css';

const BLANK = {
    name: '',
    building: '',
    floor: '',
    capacity: '20',
    venueState: 'OPEN',
    description: '',
    rules: '',
    // price per slot (1 hour)
    price: '',
    guestPrice: '',
    // price per 2 slots (2 hours)
    price2: '',
    guestPrice2: '',
};

// max length for the long text fields
const MAX_TEXT = 10000;

const BUILDINGS = ['M', 'S', 'A', 'I', 'C', 'U'];
const FLOORS = [
    { value: 'BASEMENT', label: 'Basement' },
    { value: '1', label: '1st floor' },
    { value: '2', label: '2nd floor' },
    { value: '3', label: '3rd floor' },
    { value: '4', label: '4th floor' },
    { value: '5', label: '5th floor' },
];

// categories where the admin picks a building and a floor first
const HAS_BUILDING = new Set(['tutorial', 'labs', 'lecture']);
// categories that have no capacity field
const NO_CAPACITY = new Set(['print']);

export default function AddFacility() {
    const { data: user, loading: userLoading, error: userError, reload: reloadUser } = useAsync(getCurrentUser, null);

    const [campus, setCampus] = useState('GIU');
    const [category, setCategory] = useState('sport');
    const [image, setImage] = useState('');
    const [form, setForm] = useState(BLANK);
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState(null);
    const [formError, setFormError] = useState(null);

    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

    const hasBuilding = HAS_BUILDING.has(category);
    const hasCapacity = !NO_CAPACITY.has(category);

    const chooseCampus = (v) => {
        setCampus(v);
        setCategory(CAMPUS_CATEGORIES[v]?.[0] ?? null);
        setForm((f) => ({ ...f, building: '', floor: '' }));
        setNotice(null);
        setFormError(null);
    };
    const chooseCategory = (v) => {
        setCategory(v);
        setForm((f) => ({ ...f, building: '', floor: '' }));
        setNotice(null);
        setFormError(null);
    };

    const submit = async (e) => {
        e.preventDefault();
        setNotice(null);
        setFormError(null);

        if (!image) return setFormError('Please add a facility picture (upload an image or paste an image URL).');
        if (hasBuilding && (!form.building || !form.floor)) return setFormError('Please choose the building and the floor.');
        const prices = [form.price, form.guestPrice, form.price2, form.guestPrice2].map(Number);
        if (prices.some((p) => !(p >= 0))) return setFormError('Prices cannot be negative.');
        const [price, guest, price2, guest2] = prices;

        const floorLabel = FLOORS.find((f) => f.value === form.floor)?.label ?? '';
        const location = hasBuilding ? `Building ${form.building} · ${floorLabel}` : `${campusName(campus)} Campus`;

        setBusy(true);
        try {
            const payload = {
                name: form.name.trim(),
                campus,
                category,
                sportType: CATEGORY[category]?.title || category,
                location,
                ...(hasBuilding ? { building: form.building, floor: form.floor } : {}),
                capacity: Number(form.capacity || 20),
                venueState: form.venueState || 'OPEN',
                description: form.description.trim(),
                rules: form.rules.trim() || undefined,
                image,
                imageUrl: image,
                studentPrice: price,
                staffPrice: price,
                guestPrice: guest,
                externalPrice: guest,
                peakSurcharge: 0,
                // 2-slot (2 hour) booking prices
                twoSlotStudentPrice: price2,
                twoSlotStaffPrice: price2,
                twoSlotGuestPrice: guest2,
                twoSlotExternalPrice: guest2,
            };

            if (window.TripleG1D_API?.createFacility) {
                await window.TripleG1D_API.createFacility(payload);
            } else {
                await createFacility(payload);
            }
            setNotice(`"${form.name.trim()}" was added to ${CATEGORY[category]?.title || category} (${campusName(campus)}) and initial schedules were generated.`);
            setForm(BLANK);
            setImage('');
        } catch (err) {
            setFormError(err.message);
        } finally {
            setBusy(false);
        }
    };

    const failed = userError;
    const initialLoading = userLoading && !user;
    const retry = () => { reloadUser(); };

    return (
        <div className="acct adm">
            <Header user={user} homePath="/admin/home" />

            <main className="container acct__main">

                <div className="adm-head">
                    <div>
                        <h1 className="acct__title">Add Facility</h1>
                        <p className="acct__sub">Choose the campus and the category, then fill in the facility details and upload a photo.</p>
                    </div>
                    <Link to="/admin/facilities" className="btn btn--sand"><SlidersHorizontal size={16} /> Manage All Facilities</Link>
                </div>

                {initialLoading || failed ? (
                    <PageStatus loading={initialLoading} error={failed} onRetry={retry} />
                ) : (
                    <>
                        <CampusCategoryPicker
                            campus={campus}
                            category={category}
                            onCampus={chooseCampus}
                            onCategory={chooseCategory}
                        />

                        {category && (
                            <>
                                <h2 className="bk-section">{CATEGORY[category]?.title || category} · {campusName(campus)}</h2>

                                <form className="adm-form" onSubmit={submit}>
                                    {notice && (
                                        <p className="auth__notice" role="status" style={{ display: 'flex', alignItems: 'center', gap: '.45rem' }}>
                                            <CheckCircle2 size={18} /> {notice}
                                        </p>
                                    )}

                                    <section className="coach-card">
                                        <h2>Facility picture</h2>
                                        <ImageUpload value={image} onChange={setImage} onError={setFormError} />
                                    </section>

                                    <section className="coach-card">
                                        <h2>Details &amp; Attributes</h2>
                                        <div className="coach-grid">
                                            {hasBuilding && (
                                                <>
                                                    <Field label="Building" htmlFor="f-building">
                                                        <SelectInput id="f-building" required value={form.building} onChange={set('building')}>
                                                            <option value="">Select a building</option>
                                                            {BUILDINGS.map((b) => <option key={b} value={b}>Building {b}</option>)}
                                                        </SelectInput>
                                                    </Field>
                                                    <Field label="Floor" htmlFor="f-floor">
                                                        <SelectInput id="f-floor" required value={form.floor} onChange={set('floor')}>
                                                            <option value="">Select a floor</option>
                                                            {FLOORS.map((fl) => <option key={fl.value} value={fl.value}>{fl.label}</option>)}
                                                        </SelectInput>
                                                    </Field>
                                                </>
                                            )}

                                            <Field label="Facility name" htmlFor="f-name">
                                                <TextInput id="f-name" required
                                                    placeholder={hasBuilding ? 'e.g. Room 3.12' : undefined}
                                                    value={form.name} onChange={set('name')} />
                                            </Field>

                                            {hasCapacity && (
                                                <Field label="Capacity" htmlFor="f-cap">
                                                    <TextInput id="f-cap" type="number" min="1" required value={form.capacity} onChange={set('capacity')} />
                                                </Field>
                                            )}

                                            <Field label="Initial status" htmlFor="f-state">
                                                <SelectInput id="f-state" value={form.venueState} onChange={set('venueState')}>
                                                    <option value="OPEN">Open (Visible for booking)</option>
                                                    <option value="MAINTENANCE">Closed / Maintenance</option>
                                                    <option value="EVENT">Reserved for Event</option>
                                                    <option value="TOURNAMENT">Reserved for Tournament</option>
                                                </SelectInput>
                                            </Field>

                                            <div className="coach-span">
                                                <Field label={`Description (${form.description.length}/${MAX_TEXT})`} htmlFor="f-desc">
                                                    <textarea id="f-desc" className="auth-input coach-textarea" required rows={3} maxLength={MAX_TEXT}
                                                        value={form.description} onChange={set('description')} />
                                                </Field>
                                            </div>
                                            <div className="coach-span">
                                                <Field label={`Rules & guidelines, one per line (${form.rules.length}/${MAX_TEXT})`} htmlFor="f-rules">
                                                    <textarea id="f-rules" className="auth-input coach-textarea" rows={3} maxLength={MAX_TEXT}
                                                        value={form.rules} onChange={set('rules')} />
                                                </Field>
                                            </div>
                                        </div>
                                    </section>

                                    <section className="coach-card">
                                        <h2>Price per slot (1 hour · EGP)</h2>
                                        <div className="coach-grid">
                                            <Field label="Student & staff price" htmlFor="f-price">
                                                <TextInput id="f-price" type="number" min="0" step="0.01" required
                                                    value={form.price} onChange={set('price')} />
                                            </Field>
                                            <Field label="External user price" htmlFor="f-guest">
                                                <TextInput id="f-guest" type="number" min="0" step="0.01" required
                                                    value={form.guestPrice} onChange={set('guestPrice')} />
                                            </Field>
                                        </div>
                                    </section>

                                    <section className="coach-card">
                                        <h2>Price per 2 slots (2 hours · EGP)</h2>
                                        <div className="coach-grid">
                                            <Field label="Student & staff price" htmlFor="f-price2">
                                                <TextInput id="f-price2" type="number" min="0" step="0.01" required
                                                    value={form.price2} onChange={set('price2')} />
                                            </Field>
                                            <Field label="External user price" htmlFor="f-guest2">
                                                <TextInput id="f-guest2" type="number" min="0" step="0.01" required
                                                    value={form.guestPrice2} onChange={set('guestPrice2')} />
                                            </Field>
                                        </div>
                                    </section>

                                    {formError && <p className="auth__error" role="alert">{formError}</p>}

                                    <button type="submit" className="auth__submit coach-post" disabled={busy}>
                                        {busy ? 'Adding…' : 'Add facility'}
                                    </button>
                                </form>
                            </>
                        )}
                    </>
                )}
            </main>

            <Footer />
        </div>
    );
}