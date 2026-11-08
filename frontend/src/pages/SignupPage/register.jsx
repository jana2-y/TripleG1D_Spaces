import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout, { Field, PasswordInput } from '../../components/AuthLayout';
import { register } from '../../api/auth';

const ROLES = [
    { value: 'STUDENT', label: 'Student' },
    { value: 'STAFF', label: 'Staff' },
    { value: 'EXTERNAL_GUEST', label: 'External guest' },
];

const CAMPUSES = [
    { value: 'GIU', label: 'GIU' },
    { value: 'GUC', label: 'GUC' },
    { value: 'BERLIN', label: 'GIU Berlin' },
];

export default function Register() {
    const navigate = useNavigate();
    const [form, setForm] = useState({
        fullName: '', email: '', password: '', confirm: '',
        role: 'STUDENT', campus: 'GIU',
        universityId: '', nationalId: '', faculty: '', phone: '',
    });
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);

    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
    const isGuest = form.role === 'EXTERNAL_GUEST';

    const submit = async (e) => {
        e.preventDefault();
        setError(null);

        if (form.password.length < 8) return setError('Password must be at least 8 characters.');
        if (form.password !== form.confirm) return setError('The two passwords do not match.');

        setBusy(true);
        try {
            await register({
                fullName: form.fullName.trim(),
                email: form.email.trim(),
                password: form.password,
                role: form.role,
                phone: form.phone.trim() || undefined,
                ...(isGuest
                    ? { nationalId: form.nationalId.trim() }
                    : {
                        campus: form.campus,
                        universityId: form.universityId.trim(),
                        faculty: form.faculty.trim() || undefined,
                    }),
            });
            navigate('/login', { replace: true, state: { message: 'Account created. Sign in to continue.' } });
        } catch (err) {
            setError(err.message);
            setBusy(false);
        }
    };

    return (
        <AuthLayout
            title="Create your account"
            subtitle="It takes a minute. You can book as soon as you sign in."
            footer={<>Already have an account? <Link to="/login">Sign in</Link></>}
        >
            <form className="auth__form" onSubmit={submit}>
                <Field label="Full name" htmlFor="reg-name">
                    <input id="reg-name" className="auth-input" autoComplete="name" required
                        value={form.fullName} onChange={set('fullName')} />
                </Field>

                <Field label="Email" htmlFor="reg-email">
                    <input id="reg-email" className="auth-input" type="email" autoComplete="email" required
                        value={form.email} onChange={set('email')} />
                </Field>

                <div className="auth__row">
                    <Field label="Password" htmlFor="reg-pass">
                        <PasswordInput id="reg-pass" autoComplete="new-password"
                            value={form.password} onChange={set('password')} />
                    </Field>
                    <Field label="Confirm password" htmlFor="reg-confirm">
                        <PasswordInput id="reg-confirm" autoComplete="new-password"
                            value={form.confirm} onChange={set('confirm')} />
                    </Field>
                </div>

                <div className="auth__row">
                    <Field label="I am a" htmlFor="reg-role">
                        <select id="reg-role" className="auth-input auth-select" value={form.role} onChange={set('role')}>
                            {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                        </select>
                    </Field>

                    {!isGuest && (
                        <Field label="Campus" htmlFor="reg-campus">
                            <select id="reg-campus" className="auth-input auth-select" value={form.campus} onChange={set('campus')}>
                                {CAMPUSES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                            </select>
                        </Field>
                    )}
                </div>

                {isGuest ? (
                    <Field label="National ID or passport number" htmlFor="reg-nid">
                        <input id="reg-nid" className="auth-input" required
                            value={form.nationalId} onChange={set('nationalId')} />
                    </Field>
                ) : (
                    <div className="auth__row">
                        <Field label="University ID" htmlFor="reg-uid">
                            <input id="reg-uid" className="auth-input" required
                                value={form.universityId} onChange={set('universityId')} />
                        </Field>
                        <Field label="Faculty (optional)" htmlFor="reg-faculty">
                            <input id="reg-faculty" className="auth-input"
                                value={form.faculty} onChange={set('faculty')} />
                        </Field>
                    </div>
                )}

                <Field label="Phone (optional)" htmlFor="reg-phone">
                    <input id="reg-phone" className="auth-input" type="tel" autoComplete="tel"
                        value={form.phone} onChange={set('phone')} />
                </Field>

                {error && <p className="auth__error" role="alert">{error}</p>}

                <button type="submit" className="auth__submit" disabled={busy}>
                    {busy ? 'Creating account…' : 'Create account'}
                </button>
            </form>
        </AuthLayout>
    );
}