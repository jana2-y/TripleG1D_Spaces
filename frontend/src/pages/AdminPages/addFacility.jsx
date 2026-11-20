import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Image as ImageIcon, SlidersHorizontal, Trash2 } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import CampusCategoryPicker from '../../components/CampusCategoryPicker';
import ImageUpload from '../../components/ImageUpload';
import { Field, TextInput, SelectInput } from '../../components/AuthLayout';
import { useAsync } from '../../hooks/useAsync';
import { getCurrentUser } from '../../api/users';
import { getOperationsAnalytics, createFacility, deleteFacility } from '../../api/operations';
import { CATEGORY, campusName, categoryOf } from '../../utils/campusCategories';
import '../../styles/account.css';
import '../../styles/coach.css';
import '../../styles/admin.css';

const BLANK = {
    name: '',
    sportType: '',
    location: '',
    capacity: '20',
    venueState: 'OPEN',
    description: '',
    rules: '',
    price: '',
    guestPrice: '',
    peakSurcharge: '50',
};

export default function AddFacility() {
    const { data: user, loading: userLoading, error: userError, reload: reloadUser } = useAsync(getCurrentUser, null);
    const { data: ops, loading, error, reload } = useAsync(getOperationsAnalytics, null);

    const [campus, setCampus] = useState('GIU');
    const [category, setCategory] = useState('sport');
    const [image, setImage] = useState('');
    const [form, setForm] = useState(BLANK);
    const [busy, setBusy] = useState(false);
    const [deletingId, setDeletingId] = useState(null);
    const [notice, setNotice] = useState(null);
    const [formError, setFormError] = useState(null);

    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

    // facilities already added in this campus + category
    const existing = useMemo(() => {
        if (!category) return [];
        const inCampus = (ops?.facilityHealthTracker ?? []).filter((f) => f.campus === campus);
        if (!inCampus.some((f) => categoryOf(f))) return inCampus;
        return inCampus.filter((f) => categoryOf(f) === category);
    }, [ops, campus, category]);

    const chooseCampus = (v) => {
        setCampus(v);
        setCategory(v === 'BERLIN' ? 'tabletennis' : 'sport');
        setNotice(null);
        setFormError(null);
    };
    const chooseCategory = (v) => { setCategory(v); setNotice(null); setFormError(null); };

    const submit = async (e) => {
        e.preventDefault();
        setNotice(null);
        setFormError(null);

        if (!image) return setFormError('Please add a facility picture (upload an image or paste an image URL).');
        const price = Number(form.price);
        const guest = Number(form.guestPrice);
        if (!(price >= 0) || !(guest >= 0)) return setFormError('Prices cannot be negative.');

        setBusy(true);
        try {
            const payload = {
                name: form.name.trim(),
                campus,
                category,
                sportType: form.sportType.trim() || CATEGORY[category]?.title || category,
                location: form.location.trim() || `${campusName(campus)} Campus`,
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
                peakSurcharge: Number(form.peakSurcharge || 50),
            };

            if (window.TripleG1D_API?.createFacility) {
                await window.TripleG1D_API.createFacility(payload);
            } else {
                await createFacility(payload);
            }
            setNotice(`"${form.name.trim()}" was added to ${CATEGORY[category]?.title || category} (${campusName(campus)}) and initial schedules were generated.`);
            setForm(BLANK);
            setImage('');
            reload();
        } catch (err) {
            setFormError(err.message);
        } finally {
            setBusy(false);
        }
    };

    const handleQuickDelete = async (e, f) => {
        e.preventDefault();
        e.stopPropagation();
        setNotice(null);
        setFormError(null);
        setDeletingId(f.id);
        try {
            if (window.TripleG1D_API?.deleteFacility) {
                await window.TripleG1D_API.deleteFacility(f.id);
            } else {
                await deleteFacility(f.id);
            }
            setNotice(`Deleted "${f.name}".`);
            reload();
        } catch (err) {
            setFormError(err.message);
        } finally {
            setDeletingId(null);
        }
    };

    const failed = userError || error;
    const initialLoading = (userLoading && !user) || (loading && !ops);
    const retry = () => { reloadUser(); reload(); };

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

                                {existing.length > 0 && (
                                    <ul className="adm-list">
                                        {existing.map((f) => {
                                            const photo = f.imageUrl || f.image;
                                            return (
                                                <li key={f.id} className="adm-fac">
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                                                        <div
                                                            style={{
                                                                width: '3.8rem',
                                                                height: '2.9rem',
                                                                borderRadius: '0.5rem',
                                                                overflow: 'hidden',
                                                                background: 'var(--sand)',
                                                                border: '1px solid var(--border)',
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                justifyContent: 'center',
                                                                flexShrink: 0,
                                                            }}
                                                        >
                                                            {photo ? (
                                                                <img src={photo} alt={f.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                                            ) : (
                                                                <ImageIcon size={18} style={{ color: 'var(--muted)' }} />
                                                            )}
                                                        </div>
                                                        <div className="adm-fac__body">
                                                            <strong>{f.name}</strong>
                                                            <small>
                                                                {f.location || campusName(f.campus)} · Cap: {f.capacity ?? 20} · Student/Staff: {Number(f.studentPrice).toFixed(0)} EGP · External: {Number(f.guestPrice).toFixed(0)} EGP
                                                            </small>
                                                        </div>
                                                    </div>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                        <span className={`adm-state${f.venueState === 'OPEN' ? ' adm-state--open' : ''}`}>
                                                            {String(f.venueState).replace('_', ' ')}
                                                        </span>
                                                        <button
                                                            type="button"
                                                            className="btn btn--danger"
                                                            style={{ padding: '0.35rem 0.65rem', fontSize: '0.78rem' }}
                                                            disabled={deletingId === f.id}
                                                            onClick={(e) => handleQuickDelete(e, f)}
                                                        >
                                                            <Trash2 size={13} />
                                                        </button>
                                                    </div>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                )}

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
                                            <Field label="Facility name" htmlFor="f-name">
                                                <TextInput id="f-name" required placeholder="e.g. GIU Padel Court 2" value={form.name} onChange={set('name')} />
                                            </Field>
                                            <Field label="Sport / Space type" htmlFor="f-sport">
                                                <TextInput id="f-sport" placeholder="e.g. Padel, Football, Lab, Hall" value={form.sportType} onChange={set('sportType')} />
                                            </Field>
                                            <Field label="Exact location" htmlFor="f-loc">
                                                <TextInput id="f-loc" placeholder={`e.g. ${campusName(campus)} Sports Complex`} value={form.location} onChange={set('location')} />
                                            </Field>
                                            <Field label="Capacity (players / seats)" htmlFor="f-cap">
                                                <TextInput id="f-cap" type="number" min="1" required value={form.capacity} onChange={set('capacity')} />
                                            </Field>
                                            <Field label="Initial status" htmlFor="f-state">
                                                <SelectInput id="f-state" value={form.venueState} onChange={set('venueState')}>
                                                    <option value="OPEN">Open (Visible for booking)</option>
                                                    <option value="MAINTENANCE">Closed / Maintenance</option>
                                                    <option value="EVENT">Reserved for Event</option>
                                                    <option value="TOURNAMENT">Reserved for Tournament</option>
                                                    <option value="EXAM_HALL">Exam Hall</option>
                                                </SelectInput>
                                            </Field>
                                            <Field label="Peak hour surcharge (EGP after 17:00)" htmlFor="f-peak">
                                                <TextInput id="f-peak" type="number" min="0" step="0.01" value={form.peakSurcharge} onChange={set('peakSurcharge')} />
                                            </Field>
                                            <div className="coach-span">
                                                <Field label="Description" htmlFor="f-desc">
                                                    <textarea id="f-desc" className="auth-input coach-textarea" required rows={3}
                                                        value={form.description} onChange={set('description')} />
                                                </Field>
                                            </div>
                                            <div className="coach-span">
                                                <Field label="Rules & guidelines (one per line)" htmlFor="f-rules">
                                                    <textarea id="f-rules" className="auth-input coach-textarea" rows={3}
                                                        value={form.rules} onChange={set('rules')} />
                                                </Field>
                                            </div>
                                        </div>
                                    </section>

                                    <section className="coach-card">
                                        <h2>Price (EGP per slot)</h2>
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
