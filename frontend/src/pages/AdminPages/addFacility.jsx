import { useEffect, useState } from 'react';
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
import {
    CAMPUS_CATEGORIES, CATEGORY, campusName,
    FLOOR_LABELS, buildingsOf, floorsOf, NO_CAPACITY, FREE_CATEGORIES,
} from '../../utils/campusCategories';
import '../../styles/account.css';
import '../../styles/coach.css';
import '../../styles/admin.css';
import { notify } from '../../utils/notify';

// Sports Facilities and Event Halls do NOT have Building / Floor / Room.
// Every other category REQUIRES Building, Floor, AND Room.
const NO_LOCATION_CATEGORIES = new Set(['sport', 'events']);

const BLANK = {
    name: '',
    building: '',
    floor: '',
    room: '',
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

export default function AddFacility() {
    const { data: user, loading: userLoading, error: userError, reload: reloadUser } = useAsync(getCurrentUser, null);

    const [campus, setCampus] = useState('GIU');
    const [category, setCategory] = useState('sport');
    const [image, setImage] = useState('');
    const [form, setForm] = useState(BLANK);
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState(null);
    const [formError, setFormError] = useState(null);

    // the green message stays for a few seconds, then goes away
    useEffect(() => {
        if (!notice) return undefined;
        const t = setTimeout(() => setNotice(null), 5000);
        return () => clearTimeout(t);
    }, [notice]);

    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

    const requiresLocation = Boolean(category) && !NO_LOCATION_CATEGORIES.has(category);
    const hasCapacity = !NO_CAPACITY.has(category);
    const isFree = FREE_CATEGORIES.has(category);
    const currency = campus === 'BERLIN' ? 'EUR' : 'EGP';
    const campusBuildings = buildingsOf(campus);
    const buildingFloors = form.building ? floorsOf(campus, form.building) : [];

    const chooseCampus = (v) => {
        setCampus(v);
        setCategory(CAMPUS_CATEGORIES[v]?.[0] ?? null);
        setForm((f) => ({ ...f, building: '', floor: '', room: '' }));
        setNotice(null);
    };
    const chooseCategory = (v) => {
        setCategory(v);
        setForm((f) => ({ ...f, building: '', floor: '', room: '' }));
        setNotice(null);
    };

    const submit = async (e) => {
        e.preventDefault();
        setNotice(null);
        setFormError(null);

        if (!image) return setFormError('Please add a facility picture (upload an image or paste an image URL).');

        const cleanRoom = form.room.trim();
        if (requiresLocation) {
            const missing = [];
            if (!form.building) missing.push('Building');
            if (!form.floor) missing.push('Floor');
            if (!cleanRoom) missing.push('Room');
            if (missing.length > 0) {
                return setFormError(`${missing.join(', ')} ${missing.length === 1 ? 'is' : 'are'} required for ${CATEGORY[category]?.title || category}.`);
            }
        }

        const prices = isFree
            ? [0, 0, 0, 0]
            : [form.price, form.guestPrice, form.price2, form.guestPrice2].map(Number);
        if (prices.some((p) => !(p >= 0))) return setFormError('Prices cannot be negative.');
        const [price, guest, price2, guest2] = prices;

        const floorLabel = FLOOR_LABELS[form.floor] ?? form.floor ?? '';
        const location = requiresLocation
            ? [`Building ${form.building}`, floorLabel, cleanRoom].filter(Boolean).join(' · ')
            : `${campusName(campus)} Campus`;

        setBusy(true);
        try {
            const payload = {
                name: form.name.trim(),
                campus,
                category,
                sportType: CATEGORY[category]?.title || category,
                location,
                building: requiresLocation ? form.building : null,
                floor: requiresLocation ? form.floor : null,
                room: requiresLocation ? cleanRoom : null,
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
                isFree,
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
            setFormError(null);
            notify({ kind: 'info', title: 'Facility added', text: `${form.name.trim()} was added to ${CATEGORY[category]?.title || category} (${campusName(campus)}).`, to: '/admin/facilities' });
            setNotice(`Facility "${form.name.trim()}" was added to ${CATEGORY[category]?.title || category} (${campusName(campus)}).`);
            setForm(BLANK);
            setImage('');
            window.scrollTo({ top: 0, behavior: 'smooth' });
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

                                <form className="adm-form adm-form--fac" onSubmit={submit}>
                                    {notice && (
                                        <p className="auth__notice adm-form__wide" role="status" style={{ display: 'flex', alignItems: 'center', gap: '.45rem' }}>
                                            <CheckCircle2 size={18} /> {notice}
                                        </p>
                                    )}

                                    <section className="coach-card">
                                        <h2>Facility picture</h2>
                                        <ImageUpload value={image} onChange={setImage} onError={setFormError} />
                                    </section>

                                    <section className="coach-card adm-fac-details">
                                        <h2>Details</h2>
                                        <div className="coach-grid">
                                            {requiresLocation && (
                                                <>
                                                    <Field label="Building" htmlFor="f-building">
                                                        <SelectInput id="f-building" value={form.building}
                                                            onChange={(e) => {
                                                                setFormError(null);
                                                                setForm((f) => ({ ...f, building: e.target.value, floor: '' }));
                                                            }}>
                                                            <option value="">Select building</option>
                                                            {campusBuildings.map((b) => <option key={b} value={b}>Building {b}</option>)}
                                                        </SelectInput>
                                                    </Field>
                                                    <Field label="Floor" htmlFor="f-floor">
                                                        <SelectInput id="f-floor" value={form.floor}
                                                            onChange={(e) => {
                                                                setFormError(null);
                                                                setForm((f) => ({ ...f, floor: e.target.value }));
                                                            }}>
                                                            <option value="">{form.building ? 'Select floor' : 'Select building first'}</option>
                                                            {buildingFloors.map((fl) => <option key={fl.value} value={fl.value}>{fl.label}</option>)}
                                                        </SelectInput>
                                                    </Field>
                                                    <Field label="Room" htmlFor="f-room">
                                                        <TextInput id="f-room" required placeholder="e.g. Room 3.12"
                                                            value={form.room} onChange={set('room')} />
                                                    </Field>
                                                </>
                                            )}

                                            <Field label="Facility name" htmlFor="f-name">
                                                <TextInput id="f-name" required
                                                    placeholder={requiresLocation ? 'e.g. Room 3.12' : undefined}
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

                                    {isFree ? (
                                        <section className="coach-card">
                                            <h2>Cost</h2>
                                            <button type="button" className="adm-free-pill" aria-pressed="true" disabled>
                                                Free
                                            </button>
                                            <p className="adm-note">
                                                Users only reserve a visit to this space. No payment is taken, so you can see how many people booked.
                                            </p>
                                        </section>
                                    ) : (
                                        <>
                                            <section className="coach-card">
                                                <h2>Price per slot (1 hour · {currency})</h2>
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
                                                <h2>Price per 2 slots (2 hours · {currency})</h2>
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

                                        </>
                                    )}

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