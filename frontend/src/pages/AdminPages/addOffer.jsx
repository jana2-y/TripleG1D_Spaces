import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Info } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import { Field, TextInput, SelectInput } from '../../components/AuthLayout';
import { useAsync } from '../../hooks/useAsync';
import { getCurrentUser } from '../../api/users';
import { createOffer } from '../../api/offers';
import '../../styles/account.css';
import '../../styles/coach.css';
import '../../styles/admin.css';

const AUDIENCES = [
    { value: 'INTERNAL', label: 'Students & staff' },
    { value: 'EXTERNAL', label: 'External users' },
    { value: 'ALL', label: 'Everyone' },
];

export default function AddOffer() {
    const navigate = useNavigate();
    const { data: user, loading, error, reload } = useAsync(getCurrentUser, null);

    const [form, setForm] = useState({
        title: '', description: '', discountPercent: '', pointsCost: '', audience: 'INTERNAL', expiresAt: '',
    });
    const [busy, setBusy] = useState(false);
    const [formError, setFormError] = useState(null);

    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
    const today = new Date().toISOString().slice(0, 10);

    const submit = async (e) => {
        e.preventDefault();
        setFormError(null);

        const percent = Number(form.discountPercent);
        const points = Number(form.pointsCost);
        if (!(percent >= 1 && percent <= 100)) return setFormError('The discount must be between 1% and 100%.');
        if (!Number.isInteger(points) || points < 1) return setFormError('Points must be a whole number of at least 1.');
        if (form.expiresAt < today) return setFormError('The expiry date cannot be in the past.');

        setBusy(true);
        try {
            await createOffer({
                title: form.title.trim(),
                description: form.description.trim(),
                discountPercent: percent,
                pointsCost: points,
                audience: form.audience,
                expiresAt: form.expiresAt,
            });
            navigate('/admin/home', { replace: true, state: { message: `Offer "${form.title.trim()}" was published.` } });
        } catch (err) {
            setFormError(err.message);
            setBusy(false);
        }
    };

    return (
        <div className="acct adm">
            <Header user={user} homePath="/admin/home" />

            <main className="container acct__main">

                <div>
                    <h1 className="acct__title">Add Offer</h1>
                    <p className="acct__sub">Members pay points to claim an offer and get a one-time discount code.</p>
                </div>

                {loading || error ? (
                    <PageStatus loading={loading} error={error} onRetry={reload} />
                ) : (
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
                                    <Field label="Description" htmlFor="o-desc">
                                        <textarea id="o-desc" className="auth-input coach-textarea" required rows={3}
                                            value={form.description} onChange={set('description')} />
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
                                    <TextInput id="o-exp" type="date" required min={today}
                                        value={form.expiresAt} onChange={set('expiresAt')} />
                                </Field>
                            </div>
                            <p className="adm-note">
                                <Info size={15} strokeWidth={1.8} />
                                Every offer is one-time use. After the expiry date it disappears from the member, including a claimed code that was not used.
                            </p>
                        </section>

                        {formError && <p className="auth__error" role="alert">{formError}</p>}

                        <button type="submit" className="auth__submit coach-post" disabled={busy}>
                            {busy ? 'Publishing…' : 'Publish offer'}
                        </button>
                    </form>
                )}
            </main>

            <Footer />
        </div>
    );
}