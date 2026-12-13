import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { User, Mail, Lock, Users, Building2, Contact, GraduationCap, Phone } from 'lucide-react';
import AuthLayout, { Field, PasswordInput, TextInput, SelectInput } from '../../components/AuthLayout';
import { register } from '../../api/auth';

const ROLES = [
    { value: 'STUDENT', label: 'Student' },
    { value: 'STAFF', label: 'Staff' },
    { value: 'COACH', label: 'Coach' },
    { value: 'EXTERNAL_GUEST', label: 'External user' },
];

const CAMPUSES = [
    { value: 'GIU', label: 'GIU' },
    { value: 'GUC', label: 'GUC' },
    { value: 'BERLIN', label: 'GIU Berlin' },
];

const ID_TYPES = [
    { value: 'NATIONAL_ID', label: 'National ID (14 digits)' },
    { value: 'PASSPORT', label: 'Passport (9 chars)' },
];

export default function Register() {
    const navigate = useNavigate();
    const [form, setForm] = useState({
        fullName: '', email: '', password: '', confirm: '',
        role: 'STUDENT', campus: 'GIU',
        universityId: '', idType: 'NATIONAL_ID', nationalId: '', faculty: '', phone: '',
    });
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);

    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
    const isGuest = form.role === 'EXTERNAL_GUEST';
    const isCoach = form.role === 'COACH';
    const isPassport = form.idType === 'PASSPORT';

    // campus and faculty are only for students and staff
    const showCampusFaculty = !isGuest && !isCoach;

    const submit = async (e) => {
        e.preventDefault();
        setError(null);

        if (form.password.length < 8) return setError('Password must be at least 8 characters.');
        if (form.password !== form.confirm) return setError('The two passwords do not match.');

        if (isGuest) {
            const rawDoc = String(form.nationalId ?? '');
            if (isPassport) {
                if (!/^[A-Za-z0-9]{9}$/.test(rawDoc)) {
                    return setError('Passport number must be strictly 9 alphanumeric characters (no spaces or special characters).');
                }
            } else if (!/^\d{14}$/.test(rawDoc)) {
                return setError('National ID must be strictly 14 numeric digits only (no letters, spaces, dashes, or special characters).');
            }
        }

        setBusy(true);
        try {
            const cleanDoc = isPassport ? form.nationalId.toUpperCase() : form.nationalId;
            await register({
                fullName: form.fullName.trim(),
                email: form.email.trim(),
                password: form.password,
                role: form.role,
                phone: form.phone.trim(),
                ...(isGuest
                    ? {
                        idType: form.idType,
                        nationalId: cleanDoc,
                        ...(isPassport ? { passportNumber: cleanDoc } : {}),
                    }
                    : isCoach
                        ? { universityId: form.universityId.trim() }
                        : {
                            campus: form.campus,
                            universityId: form.universityId.trim(),
                            faculty: form.faculty.trim(),
                        }),
            });
            navigate('/login', { replace: true, state: { message: 'Account created. Log in to continue.' } });
        } catch (err) {
            setError(err.message);
            setBusy(false);
        }
    };

    return (
        <AuthLayout
            title="Create your account"
            subtitle="It takes a minute. You can book as soon as you sign up."
            footer={<>Already have an account? <Link to="/login">Log in</Link></>}
        >
            <form className="auth__form auth__form--compact" onSubmit={submit}>
                <Field label="Full name" htmlFor="reg-name">
                    <TextInput id="reg-name" icon={User} autoComplete="name" required
                        value={form.fullName} onChange={set('fullName')} />
                </Field>

                <Field label="Email" htmlFor="reg-email">
                    <TextInput id="reg-email" icon={Mail} type="email" autoComplete="email" required
                        value={form.email} onChange={set('email')} />
                </Field>

                <div className="auth__row">
                    <Field label="Password" htmlFor="reg-pass">
                        <PasswordInput id="reg-pass" icon={Lock} autoComplete="new-password"
                            value={form.password} onChange={set('password')} />
                    </Field>
                    <Field label="Confirm password" htmlFor="reg-confirm">
                        <PasswordInput id="reg-confirm" icon={Lock} autoComplete="new-password"
                            value={form.confirm} onChange={set('confirm')} />
                    </Field>
                </div>

                {/* role row: Campus (student/staff), University ID (coach), or alone (external user) */}
                <div className={`auth__row${isGuest ? ' auth__row--one' : ''}`}>
                    <Field label="I am a" htmlFor="reg-role">
                        <SelectInput id="reg-role" icon={Users} required value={form.role} onChange={set('role')}>
                            {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                        </SelectInput>
                    </Field>

                    {showCampusFaculty && (
                        <Field label="Campus" htmlFor="reg-campus">
                            <SelectInput id="reg-campus" icon={Building2} required value={form.campus} onChange={set('campus')}>
                                {CAMPUSES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                            </SelectInput>
                        </Field>
                    )}

                    {isCoach && (
                        <Field label="University ID" htmlFor="reg-uid">
                            <TextInput id="reg-uid" icon={Contact} required
                                value={form.universityId} onChange={set('universityId')} />
                        </Field>
                    )}
                </div>

                {isGuest && (
                    <div className="auth__row">
                        <Field label="ID type" htmlFor="reg-id-type">
                            <SelectInput
                                id="reg-id-type"
                                icon={Contact}
                                required
                                value={form.idType}
                                onChange={(e) => {
                                    setError(null);
                                    setForm((f) => ({ ...f, idType: e.target.value, nationalId: '' }));
                                }}
                            >
                                {ID_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                            </SelectInput>
                        </Field>
                        <Field
                            label={isPassport ? 'Passport number (9 chars)' : 'National ID (14 digits)'}
                            htmlFor="reg-nid"
                        >
                            <TextInput
                                id="reg-nid"
                                icon={Contact}
                                required
                                inputMode={isPassport ? 'text' : 'numeric'}
                                maxLength={isPassport ? 9 : 14}
                                placeholder={isPassport ? 'e.g. A12345678' : '14 numeric digits'}
                                value={form.nationalId}
                                onChange={set('nationalId')}
                            />
                        </Field>
                    </div>
                )}

                {showCampusFaculty && (
                    <div className="auth__row">
                        <Field label="University ID" htmlFor="reg-uid">
                            <TextInput id="reg-uid" icon={Contact} required
                                value={form.universityId} onChange={set('universityId')} />
                        </Field>
                        <Field label="Faculty" htmlFor="reg-faculty">
                            <TextInput id="reg-faculty" icon={GraduationCap} required
                                value={form.faculty} onChange={set('faculty')} />
                        </Field>
                    </div>
                )}

                <div className="auth__full">
                    <Field label="Phone" htmlFor="reg-phone">
                        <TextInput id="reg-phone" icon={Phone} type="tel" autoComplete="tel" required
                            value={form.phone} onChange={set('phone')} />
                    </Field>
                </div>

                {error && <p className="auth__error" role="alert">{error}</p>}

                <button type="submit" className="auth__submit" disabled={busy}>
                    {busy ? 'Creating account…' : 'Create account'}
                </button>
            </form>
        </AuthLayout>
    );
}