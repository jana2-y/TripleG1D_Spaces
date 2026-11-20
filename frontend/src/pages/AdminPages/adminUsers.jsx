import { useMemo, useState } from 'react';
import { CheckCircle2, ShieldAlert, Plus, RotateCcw } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import { TextInput, SelectInput } from '../../components/AuthLayout';
import { useAsync } from '../../hooks/useAsync';
import { getCurrentUser } from '../../api/users';
import { getAllUsers, updateUserAdmin } from '../../api/operations';
import { campusName } from '../../utils/campusCategories';
import '../../styles/account.css';
import '../../styles/admin.css';

const ROLE_LABELS = {
    STUDENT: 'Student',
    STAFF: 'Staff',
    COACH: 'Coach',
    EXTERNAL_GUEST: 'External user',
    FACILITY_STAFF: 'Facility Staff',
    ADMIN: 'Admin',
};

const TABS = [
    { key: 'ALL', label: 'All' },
    { key: 'STUDENT', label: 'Students' },
    { key: 'STAFF', label: 'Staff' },
    { key: 'EXTERNAL_GUEST', label: 'External users' },
    { key: 'COACH', label: 'Coaches' },
    { key: 'FACILITY_STAFF', label: 'Facility Staff' },
    { key: 'ADMIN', label: 'Admins' },
];

export default function AdminUsers() {
    const { data: user, loading: userLoading, error: userError, reload: reloadUser } = useAsync(getCurrentUser, null);
    const { data: users, loading, error, reload } = useAsync(getAllUsers, []);

    const [tab, setTab] = useState('ALL');
    const [query, setQuery] = useState('');
    const [busyId, setBusyId] = useState(null);
    const [notice, setNotice] = useState(null);
    const [actionError, setActionError] = useState(null);

    const counts = useMemo(() => {
        const c = { ALL: users.length };
        users.forEach((u) => { c[u.role] = (c[u.role] ?? 0) + 1; });
        return c;
    }, [users]);

    const shown = useMemo(() => {
        const q = query.trim().toLowerCase();
        return users.filter((u) =>
            (tab === 'ALL' || u.role === tab) &&
            (!q || [u.fullName, u.email, u.universityId, u.phone, u.nationalId].some((v) => String(v ?? '').toLowerCase().includes(q)))
        );
    }, [users, tab, query]);

    const handleUpdateUser = async (targetUser, payload, successMsg) => {
        setNotice(null);
        setActionError(null);
        setBusyId(targetUser.id);
        try {
            if (window.TripleG1D_API?.updateUserAdmin) {
                await window.TripleG1D_API.updateUserAdmin(targetUser.id, payload);
            } else {
                await updateUserAdmin(targetUser.id, payload);
            }
            setNotice(successMsg || `Updated ${targetUser.fullName}.`);
            reload();
            if (user && Number(user.id) === Number(targetUser.id)) reloadUser();
        } catch (err) {
            setActionError(err.message);
        } finally {
            setBusyId(null);
        }
    };

    const failed = userError || error;
    const retry = () => { reloadUser(); reload(); };

    return (
        <div className="acct adm">
            <Header user={user} homePath="/admin/home" />

            <main className="container acct__main">

                <div>
                    <h1 className="acct__title">Registered Users</h1>
                    <p className="acct__sub">Everyone who signed up, filtered by role, with live wallet, cancellation, and ban controls.</p>
                </div>

                {userLoading || loading || failed ? (
                    <PageStatus loading={userLoading || loading} error={failed} onRetry={retry} />
                ) : (
                    <>
                        {notice && (
                            <p className="auth__notice" role="status" style={{ display: 'flex', alignItems: 'center', gap: '.45rem' }}>
                                <CheckCircle2 size={18} /> {notice}
                            </p>
                        )}
                        {actionError && <p className="auth__error" role="alert">{actionError}</p>}

                        <div className="adm-toolbar">
                            <div className="adm-tabs" role="tablist" aria-label="User type">
                                {TABS.map((t) => (
                                    <button
                                        key={t.key}
                                        type="button"
                                        role="tab"
                                        aria-selected={tab === t.key}
                                        className={`adm-tab${tab === t.key ? ' adm-tab--on' : ''}`}
                                        onClick={() => setTab(t.key)}
                                    >
                                        {t.label} <b>{counts[t.key] ?? 0}</b>
                                    </button>
                                ))}
                            </div>

                            <div className="adm-search">
                                <TextInput type="search" aria-label="Search users" placeholder="Search name, email or ID"
                                    value={query} onChange={(e) => setQuery(e.target.value)} />
                            </div>
                        </div>

                        <section className="card">
                            {shown.length === 0 ? (
                                <div className="acct-empty"><p>No users found.</p></div>
                            ) : (
                                <ul className="acct-list">
                                    {shown.map((u) => {
                                        const isBanned = u.bannedUntil && new Date(u.bannedUntil) > new Date();
                                        const cancelCount = Number(u.cancellationCount || 0);
                                        const hasPenalty = isBanned || cancelCount > 0 || Number(u.penaltyFee || 0) > 0;

                                        return (
                                            <li key={u.id} className="acct-row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
                                                <div className="acct-row__body" style={{ flex: 1, minWidth: '15rem' }}>
                                                    <strong>
                                                        {u.fullName}{' '}
                                                        <span className="acct-chip">{ROLE_LABELS[u.role] ?? u.role}</span>
                                                        {isBanned && (
                                                            <span
                                                                className="adm-state"
                                                                style={{ marginLeft: '0.4rem', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                                                            >
                                                                <ShieldAlert size={12} /> 1-Day Ban Active
                                                            </span>
                                                        )}
                                                    </strong>
                                                    <small>
                                                        {[
                                                            u.email,
                                                            u.phone,
                                                            u.campus && campusName(u.campus),
                                                            u.universityId && `ID ${u.universityId}`,
                                                            u.nationalId && `National ID ${u.nationalId}`,
                                                        ].filter(Boolean).join(' · ')}
                                                    </small>
                                                    <small style={{ color: 'var(--text)' }}>
                                                        Wallet: <b>{Number(u.universityCredit || 0).toFixed(2)} EGP</b> · Bonus Points: <b>{u.bonusPoints || 0}</b> · Cancellations: <b>{cancelCount}/5</b>
                                                    </small>
                                                </div>

                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                                                    <SelectInput
                                                        aria-label={`Change role for ${u.fullName}`}
                                                        value={u.role}
                                                        disabled={busyId === u.id}
                                                        style={{ width: 'auto', padding: '0.35rem 0.65rem', fontSize: '0.78rem' }}
                                                        onChange={(e) =>
                                                            handleUpdateUser(
                                                                u,
                                                                { role: e.target.value },
                                                                `Changed ${u.fullName}'s role to ${ROLE_LABELS[e.target.value] || e.target.value}.`
                                                            )
                                                        }
                                                    >
                                                        {Object.entries(ROLE_LABELS).map(([val, label]) => (
                                                            <option key={val} value={val}>{label}</option>
                                                        ))}
                                                    </SelectInput>

                                                    <button
                                                        type="button"
                                                        className="btn btn--sand"
                                                        style={{ padding: '0.35rem 0.65rem', fontSize: '0.78rem' }}
                                                        disabled={busyId === u.id}
                                                        onClick={() =>
                                                            handleUpdateUser(
                                                                u,
                                                                { addCredit: 100 },
                                                                `Added +100 EGP credit to ${u.fullName}'s wallet.`
                                                            )
                                                        }
                                                    >
                                                        <Plus size={13} /> +100 EGP
                                                    </button>

                                                    {hasPenalty && (
                                                        <button
                                                            type="button"
                                                            className="btn btn--maroon"
                                                            style={{ padding: '0.35rem 0.65rem', fontSize: '0.78rem' }}
                                                            disabled={busyId === u.id}
                                                            onClick={() =>
                                                                handleUpdateUser(
                                                                    u,
                                                                    { clearBan: true },
                                                                    `Cleared ban & reset cancellation count for ${u.fullName}.`
                                                                )
                                                            }
                                                        >
                                                            <RotateCcw size={13} /> {isBanned ? 'Unban & Reset' : 'Reset Cancellations'}
                                                        </button>
                                                    )}
                                                </div>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </section>
                    </>
                )}
            </main>

            <Footer />
        </div>
    );
}
