import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import { TextInput } from '../../components/AuthLayout';
import { useAsync } from '../../hooks/useAsync';
import { getCurrentUser } from '../../api/users';
import { getAllUsers } from '../../api/operations';
import { campusName } from '../../utils/campusCategories';
import '../../styles/account.css';
import '../../styles/admin.css';

const ROLE_LABELS = { STUDENT: 'Student', STAFF: 'Staff', COACH: 'Coach', EXTERNAL_GUEST: 'External user', ADMIN: 'Admin' };

const TABS = [
    { key: 'ALL', label: 'All' },
    { key: 'STUDENT', label: 'Students' },
    { key: 'STAFF', label: 'Staff' },
    { key: 'EXTERNAL_GUEST', label: 'External users' },
    { key: 'COACH', label: 'Coaches' },
];

export default function AdminUsers() {
    const { data: user, loading: userLoading, error: userError, reload: reloadUser } = useAsync(getCurrentUser, null);
    const { data: users, loading, error, reload } = useAsync(getAllUsers, []);

    const [tab, setTab] = useState('ALL');
    const [query, setQuery] = useState('');

    const counts = useMemo(() => {
        const c = { ALL: users.length };
        users.forEach((u) => { c[u.role] = (c[u.role] ?? 0) + 1; });
        return c;
    }, [users]);

    const shown = useMemo(() => {
        const q = query.trim().toLowerCase();
        return users.filter((u) =>
            (tab === 'ALL' || u.role === tab) &&
            (!q || [u.fullName, u.email, u.universityId, u.phone].some((v) => String(v ?? '').toLowerCase().includes(q)))
        );
    }, [users, tab, query]);

    const failed = userError || error;
    const retry = () => { reloadUser(); reload(); };

    return (
        <div className="acct adm">
            <Header user={user} homePath="/admin/home" />

            <main className="container acct__main">

                <div>
                    <h1 className="acct__title">Registered Users</h1>
                    <p className="acct__sub">Everyone who signed up, filtered by type.</p>
                </div>

                {userLoading || loading || failed ? (
                    <PageStatus loading={userLoading || loading} error={failed} onRetry={retry} />
                ) : (
                    <>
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
                                    {shown.map((u) => (
                                        <li key={u.id} className="acct-row" style={{ flexWrap: 'wrap' }}>
                                            <div className="acct-row__body">
                                                <strong>{u.fullName} <span className="acct-chip">{ROLE_LABELS[u.role] ?? u.role}</span></strong>
                                                <small>
                                                    {[
                                                        u.email,
                                                        u.phone,
                                                        u.campus && campusName(u.campus),
                                                        u.universityId && `ID ${u.universityId}`,
                                                        u.nationalId && `National ID ${u.nationalId}`,
                                                    ].filter(Boolean).join(' · ')}
                                                </small>
                                            </div>
                                        </li>
                                    ))}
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