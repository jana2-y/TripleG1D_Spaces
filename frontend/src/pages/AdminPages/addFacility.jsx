import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import CampusCategoryPicker from '../../components/CampusCategoryPicker';
import ImageUpload from '../../components/ImageUpload';
import { Field, TextInput } from '../../components/AuthLayout';
import { useAsync } from '../../hooks/useAsync';
import { getCurrentUser } from '../../api/users';
import { getOperationsAnalytics, createFacility } from '../../api/operations';
import { CATEGORY, campusName, categoryOf } from '../../utils/campusCategories';
import '../../styles/account.css';
import '../../styles/coach.css';
import '../../styles/admin.css';

const BLANK = { name: '', description: '', rules: '', price: '', guestPrice: '' };

export default function AddFacility() {
    const { data: user, loading: userLoading, error: userError, reload: reloadUser } = useAsync(getCurrentUser, null);
    const { data: ops, loading, error, reload } = useAsync(getOperationsAnalytics, null);

    const [campus, setCampus] = useState('GIU');
    const [category, setCategory] = useState(null);
    const [image, setImage] = useState('');
    const [form, setForm] = useState(BLANK);
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState(null);
    const [formError, setFormError] = useState(null);

    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

    // facilities already added in this campus + category
    const existing = useMemo(() => {
        if (!category) return [];
        const inCampus = (ops?.facilityHealthTracker ?? []).filter((f) => f.campus === campus);
        if (!inCampus.some((f) => categoryOf(f))) return [];
        return inCampus.filter((f) => categoryOf(f) === category);
    }, [ops, campus, category]);

    const chooseCampus = (v) => { setCampus(v); setCategory(null); setNotice(null); setFormError(null); };
    const chooseCategory = (v) => { setCategory(v); setNotice(null); setFormError(null); };

    const submit = async (e) => {
        e.preventDefault();
        setNotice(null);
        setFormError(null);

        if (!image) return setFormError('Please add a facility picture.');
        const price = Number(form.price);
        const guest = Number(form.guestPrice);
        if (!(price >= 0) || !(guest >= 0)) return setFormError('Prices cannot be negative.');

        setBusy(true);
        try {
            await createFacility({
                name: form.name.trim(),
                campus,
                category,
                description: form.description.trim(),
                rules: form.rules.trim() || undefined,
                image,
                studentPrice: price,
                staffPrice: price,
                guestPrice: guest,
            });
            setNotice(`"${form.name.trim()}" was added to ${CATEGORY[category].title} (${campusName(campus)}).`);
            setForm(BLANK);
            setImage('');
            reload();
        } catch (err) {
            setFormError(err.message);
        } finally {
            setBusy(false);
        }
    };

    const failed = userError || error;
    const retry = () => { reloadUser(); reload(); };

    return (
        <div className="acct adm">
            <Header user={user} homePath="/admin/home" />

            <main className="container acct__main">

                <div>
                    <h1 className="acct__title">Add Facility</h1>
                    <p className="acct__sub">Choose the campus and the category, then fill in the facility details.</p>
                </div>

                {userLoading || loading || failed ? (
                    <PageStatus loading={userLoading || loading} error={failed} onRetry={retry} />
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
                                <h2 className="bk-section">{CATEGORY[category].title} · {campusName(campus)}</h2>

                                {existing.length > 0 && (
                                    <ul className="adm-list">
                                        {existing.map((f) => (
                                            <li key={f.id} className="adm-fac">
                                                <div className="adm-fac__body">
                                                    <strong>{f.name}</strong>
                                                    <small>
                                                        Student/Staff: {Number(f.studentPrice).toFixed(0)} EGP · External: {Number(f.guestPrice).toFixed(0)} EGP
                                                    </small>
                                                </div>
                                                <span className={`adm-state${f.venueState === 'OPEN' ? ' adm-state--open' : ''}`}>
                                                    {String(f.venueState).replace('_', ' ')}
                                                </span>
                                            </li>
                                        ))}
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
                                        <h2>Details</h2>
                                        <div className="coach-grid">
                                            <div className="coach-span">
                                                <Field label="Facility name" htmlFor="f-name">
                                                    <TextInput id="f-name" required value={form.name} onChange={set('name')} />
                                                </Field>
                                            </div>
                                            <div className="coach-span">
                                                <Field label="Description" htmlFor="f-desc">
                                                    <textarea id="f-desc" className="auth-input coach-textarea" required rows={4}
                                                        value={form.description} onChange={set('description')} />
                                                </Field>
                                            </div>
                                            <div className="coach-span">
                                                <Field label="Rules & guidelines (one per line)" htmlFor="f-rules">
                                                    <textarea id="f-rules" className="auth-input coach-textarea" rows={4}
                                                        value={form.rules} onChange={set('rules')} />
                                                </Field>
                                            </div>
                                        </div>
                                    </section>

                                    <section className="coach-card">
                                        <h2>Price (EGP per hour)</h2>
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