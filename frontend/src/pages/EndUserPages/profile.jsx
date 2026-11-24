import { useEffect, useMemo, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
    Mail, Hash, MapPin, Phone, GraduationCap, LogOut, Wallet, Gift, TriangleAlert,
    User, Users, Contact, Lock, Pencil, Wrench,
} from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import Modal from '../../components/Modal';
import { Field, TextInput, PasswordInput } from '../../components/AuthLayout';

import { useAsync } from '../../hooks/useAsync';
import { usePoints, userKeyOf } from '../../hooks/usePoints';
import {
    getCurrentUser,
    getOverrides,
    updateContact,
    changePassword,
    updateProfile,
    updateSettings
} from '../../api/profile';
import { getBookings } from '../../api/bookings';
import { logout } from '../../api/auth';
import { campusLabel } from '../../api/adapters';
import { summarize, rewardStatus } from '../../utils/accountState';
import '../../styles/account.css';

const ROLE_LABELS = {
    STUDENT: 'Student',
    STAFF: 'Staff',
    COACH: 'Coach',
    EXTERNAL_GUEST: 'External user',
    FACILITY_STAFF: 'Facility Staff',
    ADMIN: 'Admin',
};

const initials = (name = '') =>
    name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('') || '?';

/* ----- popup: change email or phone ----- */
function EditForm({ label, current, type, validate, onSave, onClose }) {
    const [value, setValue] = useState('');
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);

    const submit = async (e) => {
        e.preventDefault();
        const v = value.trim();
        const problem = validate(v);
        if (problem) return setError(problem);
        if (v === current) return setError(`That is already your ${label.toLowerCase()}.`);

        setBusy(true);
        try {
            await onSave(v);
            onClose();
        } catch (err) {
            setError(err.message);
            setBusy(false);
        }
    };

    return (
        <form className="xmodal__form" onSubmit={submit}>
            <div className="xmodal__current">
                <small>Current {label.toLowerCase()}</small>
                <strong>{current || 'Not set'}</strong>
            </div>

            <Field label={`New ${label.toLowerCase()}`} htmlFor="edit-new">
                <TextInput id="edit-new" type={type} required autoFocus value={value}
                    onChange={(e) => setValue(e.target.value)} />
            </Field>

            {error && <p className="auth__error" role="alert">{error}</p>}

            <div className="xmodal__actions">
                <button type="button" className="btn btn--white" onClick={onClose}>Cancel</button>
                <button type="submit" className="btn btn--maroon" disabled={busy}>{busy ? 'Saving…' : 'Confirm'}</button>
            </div>
        </form>
    );
}

/* ----- popup: change password ----- */
function PasswordForm({ onClose }) {
    const [pass, setPass] = useState('');
    const [confirm, setConfirm] = useState('');
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);
    const [done, setDone] = useState(false);

    const submit = async (e) => {
        e.preventDefault();
        if (pass.length < 8) return setError('Password must be at least 8 characters.');
        if (pass !== confirm) return setError('The two passwords do not match.');

        setBusy(true);
        try {
            await changePassword(pass);
            setDone(true);
        } catch (err) {
            setError(err.message);
            setBusy(false);
        }
    };

    if (done) {
        return (
            <div className="xmodal__form">
                <p className="auth__notice" role="status">Your password was changed.</p>
                <div className="xmodal__actions">
                    <button type="button" className="btn btn--maroon" onClick={onClose}>Done</button>
                </div>
            </div>
        );
    }

    return (
        <form className="xmodal__form" onSubmit={submit}>
            <Field label="New password" htmlFor="pw-new">
                <PasswordInput id="pw-new" autoComplete="new-password" value={pass}
                    onChange={(e) => setPass(e.target.value)} />
            </Field>
            <Field label="Confirm new password" htmlFor="pw-confirm">
                <PasswordInput id="pw-confirm" autoComplete="new-password" value={confirm}
                    onChange={(e) => setConfirm(e.target.value)} />
            </Field>

            {error && <p className="auth__error" role="alert">{error}</p>}

            <div className="xmodal__actions">
                <button type="button" className="btn btn--white" onClick={onClose}>Cancel</button>
                <button type="submit" className="btn btn--maroon" disabled={busy}>{busy ? 'Saving…' : 'Confirm'}</button>
            </div>
        </form>
    );
}

const validators = {
    email: (v) => (/^\S+@\S+\.\S+$/.test(v) ? null : 'Enter a valid email address.'),
    phone: (v) => {
        const digits = v.replace(/\D/g, '');
        return /^[+\d\s()-]+$/.test(v) && digits.length >= 7 && digits.length <= 15
            ? null
            : 'Enter a valid phone number.';
    },
};

export default function Profile() {
    const navigate = useNavigate();
    const { data: baseUser, loading, error, reload } = useAsync(getCurrentUser, null);
    const { data: bookings } = useAsync(getBookings, []);
    const stats = useMemo(() => summarize(bookings), [bookings]);

    // saved edits are layered on top of the account data
    const userKey = userKeyOf(baseUser);
    const [local, setLocal] = useState({});
    useEffect(() => { if (baseUser) setLocal(getOverrides(userKey)); }, [baseUser, userKey]);
    const user = baseUser ? { ...baseUser, ...local } : null;

    // admins only see their account details (no booking numbers, no shortcuts)
    const isAdmin = String(user?.role).toUpperCase() === 'ADMIN';

    const earned = useMemo(() => rewardStatus(stats.finished).points, [stats.finished]);
    const points = usePoints(baseUser, earned);

    const [dialog, setDialog] = useState(null); // 'email' | 'phone' | 'password'
    const closeDialog = useCallback(() => setDialog(null), []);

    const saveField = (field) => async (value) => {
        await updateContact(userKey, field, value);
        setLocal(getOverrides(userKey));
    };

    const signOut = () => {
        logout();
        navigate('/login', { replace: true });
    };

    const banned = user?.bannedUntil && new Date(user.bannedUntil) > new Date();
    const walletBalance = user ? Number(user.universityCredit || 0) + points.bonus : 0;

    // everything the user signed up with; email, phone and password can be edited
    const details = user
        ? [
            { Icon: User, label: 'Full name', value: user.fullName },
            { Icon: Mail, label: 'Email', value: user.email, edit: 'email' },
            { Icon: Phone, label: 'Phone', value: user.phone, edit: 'phone' },
            { Icon: Users, label: 'Role', value: ROLE_LABELS[user.role] ?? user.role },
            { Icon: Hash, label: 'University ID', value: user.universityId },
            { Icon: Contact, label: 'National ID / passport', value: user.nationalId },
            { Icon: GraduationCap, label: 'Faculty', value: user.faculty },
            { Icon: MapPin, label: 'Campus', value: user.campus ? campusLabel(user.campus) : null },
        ].filter((d) => d.value)
        : [];

    return (
        <div className="acct">
            <Header user={user} homePath={isAdmin ? '/admin/home' : undefined} />

            <main className="container acct__main">
                {loading || error ? (
                    <PageStatus loading={loading} error={error} onRetry={reload} />
                ) : (
                    <>
                        <section className="acct-hero">
                            <span className="acct-avatar" aria-hidden="true">{initials(user.fullName)}</span>
                            <div className="acct-hero__text">
                                <h1 className="acct__title">{user.fullName}</h1>
                                <p className="acct__sub">
                                    <span className="acct-chip">{ROLE_LABELS[user.role] ?? user.role}</span>
                                    {user.campus && <span>{campusLabel(user.campus)}</span>}
                                </p>
                            </div>
                            <button type="button" className="btn btn--danger acct-hero__out" onClick={signOut}>
                                <LogOut size={16} strokeWidth={2} /> Sign out
                            </button>
                        </section>

                        {!isAdmin && (banned || Number(user.penaltyFee) > 0) && (
                            <p className="acct-alert" role="alert">
                                <TriangleAlert size={18} strokeWidth={1.8} />
                                {banned
                                    ? `New bookings are paused until ${new Date(user.bannedUntil).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })} because of a late cancellation.`
                                    : `A penalty fee of EGP ${user.penaltyFee} will be added to your next booking.`}
                            </p>
                        )}

                        {!isAdmin && (
                            <section className="acct-stats" aria-label="Booking summary">
                                <div className="acct-stat"><b>{stats.total}</b><span>Total bookings</span></div>
                                <div className="acct-stat"><b>{stats.upcoming}</b><span>Upcoming</span></div>
                                <div className="acct-stat"><b>{stats.finished}</b><span>Completed</span></div>
                                <div className="acct-stat"><b>{stats.cancelled}</b><span>Cancelled</span></div>
                            </section>
                        )}

                        <div className="acct-grid" style={isAdmin ? { gridTemplateColumns: 'minmax(0, 1fr)' } : undefined}>
                            <section className="card">
                                <h2 className="acct-card__title">Account details</h2>
                                <dl className="acct-details">
                                    {details.map(({ Icon, label, value, edit }) => (
                                        <div key={label} className="acct-details__row">
                                            <dt><Icon size={15} strokeWidth={1.8} /> {label}</dt>
                                            <dd className="acct-details__val">
                                                <span>{value}</span>
                                                {edit && (
                                                    <button type="button" className="acct-edit" onClick={() => setDialog(edit)}
                                                        aria-label={`Edit ${label.toLowerCase()}`}>
                                                        <Pencil size={13} strokeWidth={2} /> Edit
                                                    </button>
                                                )}
                                            </dd>
                                        </div>
                                    ))}

                                    <div className="acct-details__row">
                                        <dt><Lock size={15} strokeWidth={1.8} /> Password</dt>
                                        <dd className="acct-details__val">
                                            <span>••••••••</span>
                                            <button type="button" className="acct-edit" onClick={() => setDialog('password')}
                                                aria-label="Change password">
                                                <Pencil size={13} strokeWidth={2} /> Change
                                            </button>
                                        </dd>
                                    </div>
                                </dl>
                            </section>

                            {!isAdmin && (
                                <section className="card">
                                    <h2 className="acct-card__title">Shortcuts</h2>
                                    <div className="acct-links">
                                        <Link to="/wallet" className="acct-link">
                                            <Wallet size={20} strokeWidth={1.8} />
                                            <span><strong>Wallet</strong><small>EGP {walletBalance.toFixed(2)} available</small></span>
                                        </Link>
                                        <Link to="/rewards" className="acct-link">
                                            <Gift size={20} strokeWidth={1.8} />
                                            <span><strong>Rewards</strong><small>{points.available} points available</small></span>
                                        </Link>
                                        <Link to="/past-bookings" className="acct-link">
                                            <Hash size={20} strokeWidth={1.8} />
                                            <span><strong>Bookings history</strong><small>Active, finished and cancelled</small></span>
                                        </Link>

                                        {(user.role === 'STAFF' || user.role === 'FACILITY_STAFF') && (
                                            <Link to="/facility/home" className="acct-link">
                                                <Wrench size={20} strokeWidth={1.8} />
                                                <span><strong>Facility Operations</strong><small>Tasks, check-in &amp; venue state</small></span>
                                            </Link>
                                        )}
                                    </div>
                                </section>
                            )}
                        </div>
                    </>
                )}
            </main>

            <Footer />

            <Modal open={dialog === 'email'} title="Change email" onClose={closeDialog}>
                <EditForm label="Email" type="email" current={user?.email} validate={validators.email}
                    onSave={saveField('email')} onClose={closeDialog} />
            </Modal>
            <Modal open={dialog === 'phone'} title="Change phone number" onClose={closeDialog}>
                <EditForm label="Phone number" type="tel" current={user?.phone} validate={validators.phone}
                    onSave={saveField('phone')} onClose={closeDialog} />
            </Modal>
            <Modal open={dialog === 'password'} title="Change password" onClose={closeDialog}>
                <PasswordForm onClose={closeDialog} />
            </Modal>
        </div>
    );
}