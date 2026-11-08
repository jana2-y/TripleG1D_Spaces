import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AuthLayout, { Field, PasswordInput } from '../../components/AuthLayout';
import { login } from '../../api/auth';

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
            await login(email.trim(), password);
            navigate(location.state?.from?.pathname ?? '/home', { replace: true });
        } catch (err) {
            setError(err.message);
            setBusy(false);
        }
    };

    return (
        <AuthLayout
            title="Welcome back"
            subtitle="Sign in to see your bookings and reserve a new slot."
            footer={<>New here? <Link to="/register">Create an account</Link></>}
        >
            <form className="auth__form" onSubmit={submit}>
                {location.state?.message && <p className="auth__notice" role="status">{location.state.message}</p>}

                <Field label="Email" htmlFor="login-email">
                    <input
                        id="login-email"
                        className="auth-input"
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