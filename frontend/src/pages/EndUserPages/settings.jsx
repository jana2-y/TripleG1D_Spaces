import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, User, Phone, GraduationCap, Building2, Globe, Lock, CheckCircle2 } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import { Field, TextInput, SelectInput, PasswordInput } from '../../components/AuthLayout';
import { useAsync } from '../../hooks/useAsync';
import { getCurrentUser, updateSettings } from '../../api/users';
import '../../styles/account.css';
import '../../styles/coach.css';
import '../../styles/login.css';

const CAMPUSES = [
    { value: 'GIU', label: 'GIU' },
    { value: 'GUC', label: 'GUC' },
    { value: 'BERLIN', label: 'GIU Berlin' },
];

export default function Settings() {
    const { data: user, loading, error, reload } = useAsync(getCurrentUser, null);

    const [form, setForm] = useState({
        fullName: '',
        phone: '',
        faculty: '',
        campus: 'GIU',
        preferredLang: 'en',
        currentPassword: '',
        newPassword: '',
    });
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState(null);
    const [saveError, setSaveError] = useState(null);

    useEffect(() => {
        if (user) {
            setForm((prev) => ({
                ...prev,
                fullName: user.fullName || '',
                phone: user.phone || '',
                faculty: user.faculty || '',
                campus: user.campus || 'GIU',
                preferredLang: user.preferredLang || 'en',
            }));
        }
    }, [user]);

    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

    const handleSubmit = async (e) => {
        e.preventDefault();
        setNotice(null);
        setSaveError(null);
        setBusy(true);
        try {
            const payload = {
                fullName: form.fullName.trim(),
                phone: form.phone.trim(),
                faculty: form.faculty.trim(),
                campus: form.campus,
                preferredLang: form.preferredLang,
                ...(form.newPassword ? {
                    currentPassword: form.currentPassword,
                    newPassword: form.newPassword,
                } : {}),
            };
            await updateSettings(payload);
            setForm((f) => ({ ...f, currentPassword: '', newPassword: '' }));
            setNotice('Account settings saved to database.');
            reload();
        } catch (err) {
            setSaveError(err.message);
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="acct">
            <Header user={user} />

            <main className="container acct__main" style={{ maxWidth: '58rem' }}>
                <Link to="/profile" className="coach__back"><ArrowLeft size={16} /> Back to profile</Link>

                <div>
                    <h1 className="acct__title">Settings</h1>
                    <p className="acct__sub">Update your personal details, campus preference, and account password.</p>
                </div>

                {loading || error ? (
                    <PageStatus loading={loading} error={error} onRetry={reload} />
                ) : (
                    <form className="coach-form" onSubmit={handleSubmit}>
                        <section className="coach-card">
                            <h2>Profile Details</h2>
                            <div className="coach-grid">
                                <Field label="Full name" htmlFor="set-name">
                                    <TextInput id="set-name" icon={User} required value={form.fullName} onChange={set('fullName')} />
                                </Field>

                                <Field label="Phone number" htmlFor="set-phone">
                                    <TextInput id="set-phone" icon={Phone} type="tel" value={form.phone} onChange={set('phone')} />
                                </Field>

                                <Field label="Faculty / Department" htmlFor="set-faculty">
                                    <TextInput id="set-faculty" icon={GraduationCap} value={form.faculty} onChange={set('faculty')} />
                                </Field>

                                <Field label="Primary Campus" htmlFor="set-campus">
                                    <SelectInput id="set-campus" icon={Building2} value={form.campus} onChange={set('campus')}>
                                        {CAMPUSES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                                    </SelectInput>
                                </Field>

                                <Field label="Preferred Language" htmlFor="set-lang">
                                    <SelectInput id="set-lang" icon={Globe} value={form.preferredLang} onChange={set('preferredLang')}>
                                        <option value="en">English</option>
                                        <option value="ar">العربية (Arabic)</option>
                                    </SelectInput>
                                </Field>
                            </div>
                        </section>

                        <section className="coach-card">
                            <h2>Change Password (Optional)</h2>
                            <div className="coach-grid">
                                <Field label="Current password" htmlFor="set-cur-pass">
                                    <PasswordInput
                                        id="set-cur-pass"
                                        icon={Lock}
                                        required={false}
                                        value={form.currentPassword}
                                        onChange={set('currentPassword')}
                                    />
                                </Field>

                                <Field label="New password (min 8 chars)" htmlFor="set-new-pass">
                                    <PasswordInput
                                        id="set-new-pass"
                                        icon={Lock}
                                        required={false}
                                        value={form.newPassword}
                                        onChange={set('newPassword')}
                                    />
                                </Field>
                            </div>
                        </section>

                        {notice && (
                            <p className="auth__notice" role="status" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                                <CheckCircle2 size={18} /> {notice}
                            </p>
                        )}
                        {saveError && <p className="auth__error" role="alert">{saveError}</p>}

                        <button type="submit" className="auth__submit coach-post" disabled={busy}>
                            {busy ? 'Saving…' : 'Save changes'}
                        </button>
                    </form>
                )}
            </main>

            <Footer />
        </div>
    );
}
