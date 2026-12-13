import { Children, isValidElement, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronDown, Eye, EyeOff } from 'lucide-react';
import brandImg from '../assets/login-signup.jpg';
import '../styles/login.css';

export function Field({ label, htmlFor, children }) {
    return (
        <div className="auth-field">
            <label htmlFor={htmlFor}>{label}</label>
            {children}
        </div>
    );
}

/* Text input with an optional icon (the icon only shows on phones) */
export function TextInput({ icon: Icon, className = '', ...props }) {
    return (
        <div className="auth-icon-wrap">
            {Icon && <Icon className="auth-icon" size={18} strokeWidth={1.8} aria-hidden="true" />}
            <input
                className={`auth-input${Icon ? ' auth-input--icon' : ''} ${className}`.trim()}
                {...props}
            />
        </div>
    );
}

/* Custom dropdown. Same props as before: it reads the <option> children
   and calls onChange({ target: { value } }) like a normal select. */
export function SelectInput({ id, icon: Icon, value, onChange, children }) {
    const options = Children.toArray(children)
        .filter(isValidElement)
        .map((o) => ({ value: String(o.props.value), label: o.props.children }));

    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(0);
    const wrapRef = useRef(null);

    const selectedIndex = Math.max(0, options.findIndex((o) => o.value === String(value)));
    const selected = options[selectedIndex];

    // close when clicking outside
    useEffect(() => {
        if (!open) return;
        const close = (e) => {
            if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
        };
        document.addEventListener('pointerdown', close);
        return () => document.removeEventListener('pointerdown', close);
    }, [open]);

    const openMenu = () => {
        setActive(selectedIndex);
        setOpen(true);
    };

    const choose = (i) => {
        onChange?.({ target: { value: options[i].value } });
        setOpen(false);
    };

    const onKeyDown = (e) => {
        if (e.key === 'Escape') return setOpen(false);
        if (e.key === 'Tab') return setOpen(false);

        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            if (!open) return openMenu();
            const step = e.key === 'ArrowDown' ? 1 : -1;
            setActive((a) => (a + step + options.length) % options.length);
        } else if (e.key === 'Home' && open) {
            e.preventDefault();
            setActive(0);
        } else if (e.key === 'End' && open) {
            e.preventDefault();
            setActive(options.length - 1);
        } else if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            open ? choose(active) : openMenu();
        }
    };

    return (
        <div ref={wrapRef} className={`auth-dd${open ? ' auth-dd--open' : ''}`}>
            {Icon && <Icon className="auth-icon" size={18} strokeWidth={1.8} aria-hidden="true" />}

            <button
                type="button"
                id={id}
                className={`auth-input auth-dd__btn${Icon ? ' auth-input--icon' : ''}`}
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-controls={`${id}-list`}
                onClick={() => (open ? setOpen(false) : openMenu())}
                onKeyDown={onKeyDown}
            >
                <span>{selected?.label}</span>
            </button>
            <ChevronDown className="auth-dd__chevron" size={16} strokeWidth={2} aria-hidden="true" />

            {open && (
                <ul
                    id={`${id}-list`}
                    className="auth-dd__menu"
                    role="listbox"
                    aria-activedescendant={`${id}-opt-${active}`}
                >
                    {options.map((o, i) => (
                        <li
                            key={o.value}
                            id={`${id}-opt-${i}`}
                            role="option"
                            aria-selected={o.value === String(value)}
                            className={`auth-dd__opt${i === active ? ' auth-dd__opt--active' : ''}`}
                            onMouseEnter={() => setActive(i)}
                            onClick={() => choose(i)}
                        >
                            <span>{o.label}</span>
                            {o.value === String(value) && <Check size={15} strokeWidth={2.4} aria-hidden="true" />}
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

export function PasswordInput({ id, value, onChange, autoComplete, icon: Icon }) {
    const [visible, setVisible] = useState(false);
    return (
        <div className="auth-password">
            {Icon && <Icon className="auth-icon" size={18} strokeWidth={1.8} aria-hidden="true" />}
            <input
                id={id}
                className={`auth-input${Icon ? ' auth-input--icon' : ''}`}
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
        <div className="auth" style={{ '--brand-img': `url(${brandImg})` }}>
            <aside className="auth__brand">
                <Link to="/" className="auth__logo">TripleG1D</Link>
                <p className="auth__tagline">University Spaces Reservation</p>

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