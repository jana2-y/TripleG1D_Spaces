import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Mail, Phone, Users, Hash, MapPin, Lock, Pencil, LogOut } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import { useAsync } from '../../hooks/useAsync';
import * as usersApi from '../../api/users';
import { getCurrentUser } from '../../api/users';

// uses whichever update function your api/users.js already has
const saveProfile = async (patch) => {
    const api = window.TripleG1D_API;
    const fn = usersApi.updateCurrentUser ?? usersApi.updateProfile ?? usersApi.updateUser
        ?? api?.updateProfile?.bind(api) ?? api?.updateCurrentUser?.bind(api) ?? api?.updateUser?.bind(api);
    if (!fn) throw new Error('Editing is not connected yet. Add an update function for the profile to api/users.js.');
    return fn(patch);
};
import { initials } from '../../utils/programs';
import '../../styles/coach.css';

function Row({ icon: Icon, label, children, action }) {
    return (
        <div className="pf-row">
            <span className="pf-row__label"><Icon size={17} strokeWidth={1.8} /> {label}</span>
            <span className="pf-row__value">{children}</span>
            {action}
        </div>
    );
}

export default function CoachProfile() {
    const navigate = useNavigate();
    const { data: user, loading, error, reload } = useAsync(getCurrentUser, null);

    const [editing, setEditing] = useState(null); // 'email' | 'phone' | null
    const [draft, setDraft] = useState('');
    const [saving, setSaving] = useState(false);
    const [msg, setMsg] = useState(null);

    const startEdit = (key) => { setEditing(key); setDraft(user[key] ?? ''); setMsg(null); };

    const save = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            await saveProfile({ [editing]: draft.trim() });
            setEditing(null);
            reload();
        } catch (err) {
            setMsg(err.message);
        } finally {
            setSaving(false);
        }
    };

    // swap this for your existing sign-out logic if you already have one
    const signOut = () => {
        localStorage.clear();
        sessionStorage.clear();
        navigate('/login', { replace: true });
    };

    const editable = (key, type) =>
        editing === key ? (
            <form className="pf-edit" onSubmit={save}>
                <input className="auth-input" type={type} value={draft} required autoFocus onChange={(e) => setDraft(e.target.value)} />
                <button type="submit" className="pf-btn pf-btn--solid" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
                <button type="button" className="pf-btn" onClick={() => setEditing(null)}>Cancel</button>
            </form>
        ) : (
            user[key] || '-'
        );

    const editBtn = (key) =>
        editing === key ? null : (
            <button type="button" className="pf-btn" onClick={() => startEdit(key)}><Pencil size={13} /> Edit</button>
        );

    const name = user?.fullName || user?.name || '';

    return (
        <div className="coach de">
            <Header user={user} homePath="/coach/home" />

            <main className="container coach__main coach__main--wide">
                {loading || error ? (
                    <PageStatus loading={loading} error={error} onRetry={reload} />
                ) : (
                    <div className="pf">
                        <section className="pf-hero">
                            <span className="pf-avatar" aria-hidden="true">{initials(name)}</span>
                            <div className="pf-hero__id">
                                <h1>{name}</h1>
                                <p><span className="pf-badge">Coach</span> <span>{user.university ?? user.campus}</span></p>
                            </div>
                            <button type="button" className="pf-signout" onClick={signOut}>
                                <LogOut size={16} /> Sign out
                            </button>
                        </section>

                        <section className="coach-card">
                            <h2>Account details</h2>
                            {msg && <p className="auth__error" role="alert">{msg}</p>}

                            <Row icon={User} label="Full name">{name}</Row>
                            <Row icon={Mail} label="Email" action={editBtn('email')}>{editable('email', 'email')}</Row>
                            <Row icon={Phone} label="Phone" action={editBtn('phone')}>{editable('phone', 'tel')}</Row>
                            <Row icon={Users} label="Role">Coach</Row>
                            <Row icon={Hash} label="University ID">{user.universityId ?? user.universityID ?? '-'}</Row>
                            <Row icon={MapPin} label="Campus">{user.university ?? user.campus ?? '-'}</Row>
                            <Row
                                icon={Lock}
                                label="Password"
                                action={
                                    <button type="button" className="pf-btn" onClick={() => navigate('/profile/password')}>
                                        <Pencil size={13} /> Change
                                    </button>
                                }
                            >
                                ••••••••
                            </Row>
                        </section>
                    </div>
                )}
            </main>

            <Footer />
        </div>
    );
}