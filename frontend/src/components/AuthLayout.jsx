import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import '../styles/login.css';

export function Field({ label, htmlFor, children }) {
    return (
        <div className="auth-field">
            <label htmlFor={htmlFor}>{label}</label>
            {children}
        </div>
    );
}

export function PasswordInput({ id, value, onChange, autoComplete }) {
    const [visible, setVisible] = useState(false);
    return (
        <div className="auth-password">
            <input
                id={id}
                className="auth-input"
                type={visible ? 'text' : 'password'}
                autoComplete={autoComplete}
                required
                value={value}
                onChange={onChange}
            />
            <button
                type="button"
                className="auth-password__toggle"
                onClick={() => setVisible((v) => !v)}
                aria-label={visible ? 'Hide password' : 'Show password'}
            >
                {visible ? <EyeOff size={18} strokeWidth={1.8} /> : <Eye size={18} strokeWidth={1.8} />}
            </button>
        </div>
    );
}

export default function AuthLayout({ title, subtitle, footer, children }) {
    return (
        <div className="auth">
            <aside className="auth__brand">
                <Link to="/" className="auth__logo">TripleG1D</Link>

                <div className="auth__pitch">
                    <h2>Book a court, hall or room on your campus.</h2>
                    <p>GIU, GUC and GIU Berlin. See what is free, hold your slot, and pay in one step.</p>
                </div>
            </aside>

            <main className="auth__panel">
                <div className="auth__wrap">
                    <header className="auth__head">
                        <h1>{title}</h1>
                        <p>{subtitle}</p>
                    </header>

                    {children}

                    {footer && <p className="auth__switch">{footer}</p>}
                </div>
            </main>
        </div>
    );
}