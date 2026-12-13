import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Mail, Lock } from 'lucide-react';
import AuthLayout, { Field, PasswordInput, TextInput } from '../../components/AuthLayout';
import { login } from '../../api/auth';
import { getStoredUser } from '../../api/client';
import { homeForRole } from '../../utils/homeFor';

export default function Login() {
    const navigate = useNavigate();
    const location = useLocation();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);

    const submit = async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
            const res = await login(email.trim(), password);
            const role = (res?.user ?? getStoredUser())?.role;
            const home = homeForRole(role);

            // go back to the page the user was trying to open only if it is not a different role's home
            const from = location.state?.from?.pathname;
            const target = role === 'STUDENT' || role === 'STAFF' || role === 'EXTERNAL_GUEST' ? (from ?? home) : home;

            navigate(target, { replace: true });
        } catch (err) {
            setError(err.message);
            setBusy(false);
        }
    };

    return (
        <AuthLayout
            title="Welcome back"
            subtitle="Log in to see your bookings and reserve a new slot."
            footer={<>New here? <Link to="/register">Create an account</Link></>}
        >
            <form className="auth__form" onSubmit={submit}>
                {location.state?.message && <p className="auth__notice" role="status">{location.state.message}</p>}

                <Field label="Email" htmlFor="login-email">
                    <TextInput
                        id="login-email"
                        icon={Mail}
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                    />
                </Field>

                <Field label="Password" htmlFor="login-password">
                    <PasswordInput
                        id="login-password"
                        icon={Lock}
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                    />
                </Field>

                {error && <p className="auth__error" role="alert">{error}</p>}

                <button type="submit" className="auth__submit" disabled={busy}>
                    {busy ? 'Signing in…' : 'Sign in'}
                </button>
            </form>
        </AuthLayout>
    );
}