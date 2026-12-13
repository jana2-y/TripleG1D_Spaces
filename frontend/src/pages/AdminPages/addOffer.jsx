import { useEffect, useState } from 'react';
import { Info, Trash2, CheckCircle2, Tag } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import { Field, TextInput, SelectInput } from '../../components/AuthLayout';
import { DatePicker } from '../../components/CoachDateTimePickers';
import { useAsync } from '../../hooks/useAsync';
import { getCurrentUser } from '../../api/users';
import { getOffers, createOffer, APPLIES_TO_OPTIONS, appliesToLabel } from '../../api/offers';
import { deleteRewardItem } from '../../api/rewards';
import '../../styles/account.css';
import '../../styles/coach.css';
import '../../styles/admin.css';
import { notify } from '../../utils/notify';

const AUDIENCES = [
    { value: 'INTERNAL', label: 'Students & staff' },
    { value: 'EXTERNAL', label: 'External users' },
    { value: 'ALL', label: 'Everyone' },
];

export default function AddOffer() {
    const { data: user, loading, error, reload } = useAsync(getCurrentUser, null);
    const { data: offers, reload: reloadOffers } = useAsync(getOffers, []);

    const [form, setForm] = useState({
        title: '', code: '', discountPercent: '', pointsCost: '', audience: 'INTERNAL', appliesTo: 'ALL', expiresAt: '',
    });
    const [busy, setBusy] = useState(false);
    const [deletingId, setDeletingId] = useState(null);
    const [notice, setNotice] = useState(null);
    const [formError, setFormError] = useState(null);

    // the green message stays for a few seconds, then goes away
    useEffect(() => {
        if (!notice) return undefined;
        const t = setTimeout(() => setNotice(null), 5000);
        return () => clearTimeout(t);
    }, [notice]);

    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
    const today = new Date().toISOString().slice(0, 10);

    const submit = async (e) => {
        e.preventDefault();
        setNotice(null);

        const code = form.code.trim().toUpperCase();
        if (!/^[A-Z0-9_-]{3,30}$/.test(code)) return setFormError('The code must be 3 to 30 letters, numbers, - or _ (no spaces).');
        const percent = Number(form.discountPercent);
        const points = Number(form.pointsCost);
        if (!(percent >= 1 && percent <= 100)) return setFormError('The discount must be between 1% and 100%.');
        if (!Number.isInteger(points) || points < 1) return setFormError('Points must be a whole number of at least 1.');
        if (!form.expiresAt) return setFormError('Please choose the expiry date.');
        if (form.expiresAt < today) return setFormError('The expiry date cannot be in the past.');

        setBusy(true);
        try {
            await createOffer({
                title: form.title.trim(),
                // the server still expects a description, so it is built from the offer itself
                description: `${percent}% off with code ${code}`,
                code,
                // every member can use the offer only once
                oneUsePerUser: true,
                discountPercent: percent,
                pointsCost: points,
                audience: form.audience,
                appliesTo: form.appliesTo,
                expiresAt: form.expiresAt,
            });
            setFormError(null);
            notify({ kind: 'info', title: 'Offer added', text: `${form.title.trim()} was added.`, to: '/admin/offers/new' });
            setNotice(`Offer "${form.title.trim()}" was published.`);
            setForm({ title: '', code: '', discountPercent: '', pointsCost: '', audience: 'INTERNAL', appliesTo: 'ALL', expiresAt: '' });
            reloadOffers();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch (err) {
            setFormError(err.message);
        } finally {
            setBusy(false);
        }
    };

    const handleDeleteOffer = async (offer) => {
        setFormError(null);
        setNotice(null);
        setDeletingId(offer.id);
        try {
            await deleteRewardItem(offer.id);
            setNotice(`Removed offer "${offer.title}".`);
            reloadOffers();
        } catch (err) {
            setFormError(err.message);
        } finally {
            setDeletingId(null);
        }
    };

    return (
        <div className="acct adm">
            <Header user={user} homePath="/admin/home" />

            <main className="container acct__main">

                <div>
                    <h1 className="acct__title">Add Offer</h1>
                    <p className="acct__sub">Members pay points to claim an offer and get the offer's discount code.</p>
                </div>

                {loading || error ? (
                    <PageStatus loading={loading} error={error} onRetry={reload} />
                ) : (
                    <>
                        {notice && (
                            <p className="auth__notice" role="status" style={{ display: 'flex', alignItems: 'center', gap: '.45rem' }}>
                                <CheckCircle2 size={18} /> {notice}
                            </p>
                        )}

                        <div className="adm-offers">
                            <form className="adm-form" onSubmit={submit}>
                                <section className="coach-card">
                                    <h2>Offer details</h2>
                                    <div className="coach-grid">
                                        <div className="coach-span">
                                            <Field label="Offer title" htmlFor="o-title">
                                                <TextInput id="o-title" required value={form.title} onChange={set('title')} />
                                            </Field>
                                        </div>
                                        <div className="coach-span">
                                            <Field label="Code" htmlFor="o-code">
                                                <TextInput id="o-code" required maxLength={30} placeholder="e.g. SUMMER20"
                                                    value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))} />
                                            </Field>
                                        </div>

                                        <Field label="Discount (%)" htmlFor="o-pct">
                                            <TextInput id="o-pct" type="number" min="1" max="100" required
                                                value={form.discountPercent} onChange={set('discountPercent')} />
                                        </Field>
                                        <Field label="Points required" htmlFor="o-pts">
                                            <TextInput id="o-pts" type="number" min="1" step="1" required
                                                value={form.pointsCost} onChange={set('pointsCost')} />
                                        </Field>
                                    </div>
                                </section>

                                <section className="coach-card">
                                    <h2>Who sees it and until when</h2>
                                    <div className="coach-grid">
                                        <Field label="Show to" htmlFor="o-aud">
                                            <SelectInput id="o-aud" value={form.audience} onChange={set('audience')}>
                                                {AUDIENCES.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
                                            </SelectInput>
                                        </Field>
                                        <Field label="Expires on" htmlFor="o-exp">
                                            <DatePicker id="o-exp" min={today} value={form.expiresAt} onChange={set('expiresAt')} />
                                        </Field>
                                        <div className="coach-span">
                                            <Field label="Applies to" htmlFor="o-applies">
                                                <SelectInput id="o-applies" value={form.appliesTo} onChange={set('appliesTo')}>
                                                    {APPLIES_TO_OPTIONS.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
                                                </SelectInput>
                                            </Field>
                                        </div>
                                    </div>
                                    <p className="adm-note">
                                        <Info size={15} strokeWidth={1.8} />
                                        Everyone who claims this offer gets the same code, and each member can use it only once. After the expiry date it disappears from the member.
                                    </p>
                                </section>

                                {formError && <p className="auth__error" role="alert">{formError}</p>}

                                <button type="submit" className="auth__submit coach-post" disabled={busy}>
                                    {busy ? 'Publishing…' : 'Publish offer'}
                                </button>
                            </form>

                            <section className="card adm-offers__list">
                                <h2 className="acct-card__title">Active Offers ({offers?.length ?? 0})</h2>
                                {!offers || offers.length === 0 ? <p className="rep-empty">No active offers yet.</p> : (
                                    <ul className="acct-list">
                                        {(offers).map((o) => (
                                            <li key={o.id} className="acct-row">
                                                <span className="acct-row__icon"><Tag size={18} /></span>
                                                <div className="acct-row__body">
                                                    <strong>
                                                        {o.title}{' '}
                                                        <span className="acct-chip" style={{ fontSize: '.68rem', padding: '.1rem .5rem' }}>{o.audience || 'ALL'}</span>{' '}
                                                        <span className="acct-chip" style={{ fontSize: '.68rem', padding: '.1rem .5rem' }}>{appliesToLabel(o.appliesTo)}</span>
                                                    </strong>
                                                    {o.expiresAt && <small>Expires: {o.expiresAt}</small>}
                                                    <small>{o.pointsCost} points{o.code ? ` · Code: ${o.code}` : ''}</small>
                                                </div>
                                                <button
                                                    type="button"
                                                    className="btn btn--danger"
                                                    disabled={deletingId === o.id}
                                                    onClick={() => handleDeleteOffer(o)}
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </section>
                        </div>
                    </>
                )}
            </main>

            <Footer />
        </div>
    );
}