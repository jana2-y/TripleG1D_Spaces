import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Plus } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import CampusCategoryPicker from '../../components/CampusCategoryPicker';
import { useAsync } from '../../hooks/useAsync';
import { getCurrentUser } from '../../api/users';
import { getOperationsAnalytics, updateVenueState } from '../../api/operations';
import { CATEGORY, campusName, categoryOf } from '../../utils/campusCategories';
import '../../styles/account.css';
import '../../styles/login.css';
import '../../styles/admin.css';

const STATES = [
    { value: 'OPEN', label: 'Open' },
    { value: 'MAINTENANCE', label: 'Closed' },
    { value: 'EVENT', label: 'Event' },
    { value: 'TOURNAMENT', label: 'Tournament' },
];

const NOTES = {
    OPEN: 'Visible to users',
    MAINTENANCE: 'Closed · hidden from users',
    EVENT: 'Used for an event · hidden from booking',
    TOURNAMENT: 'Used for a tournament · hidden from booking',
    EXAM_HALL: 'Exam hall · hidden from booking',
};

export default function AdminFacilities() {
    const { data: user, loading: userLoading, error: userError, reload: reloadUser } = useAsync(getCurrentUser, null);
    const { data: ops, loading, error, reload } = useAsync(getOperationsAnalytics, null);

    const [campus, setCampus] = useState('GIU');
    const [category, setCategory] = useState(null);
    const [busy, setBusy] = useState(null);
    const [notice, setNotice] = useState(null);
    const [actionError, setActionError] = useState(null);

    // if none of the facilities has a category yet, show all of the campus so nothing is lost
    const list = useMemo(() => {
        if (!category) return [];
        const inCampus = (ops?.facilityHealthTracker ?? []).filter((f) => f.campus === campus);
        return inCampus.some((f) => categoryOf(f)) ? inCampus.filter((f) => categoryOf(f) === category) : inCampus;
    }, [ops, campus, category]);

    const setState = async (f, state) => {
        setNotice(null);
        setActionError(null);
        setBusy(f.id);
        try {
            await updateVenueState(f.id, state, `Admin set state to ${state}`);
            setNotice(`${f.name} is now ${STATES.find((s) => s.value === state)?.label.toLowerCase()}.`);
            reload();
        } catch (err) {
            setActionError(err.message);
        } finally {
            setBusy(null);
        }
    };

    const failed = userError || error;
    const retry = () => { reloadUser(); reload(); };

    return (
        <div className="acct adm">
            <Header user={user} homePath="/admin/home" />

            <main className="container acct__main">

                <div className="adm-head">
                    <div>
                        <h1 className="acct__title">Manage Facilities</h1>
                        <p className="acct__sub">Closed facilities and facilities used for events or tournaments are hidden from booking.</p>
                    </div>
                    <Link to="/admin/facilities/new" className="btn btn--maroon"><Plus size={16} /> Add Facility</Link>
                </div>

                {userLoading || loading || failed ? (
                    <PageStatus loading={userLoading || loading} error={failed} onRetry={retry} />
                ) : (
                    <>
                        <CampusCategoryPicker
                            campus={campus}
                            category={category}
                            onCampus={(v) => { setCampus(v); setCategory(null); }}
                            onCategory={setCategory}
                        />

                        {notice && (
                            <p className="auth__notice" role="status" style={{ display: 'flex', alignItems: 'center', gap: '.45rem' }}>
                                <CheckCircle2 size={18} /> {notice}
                            </p>
                        )}
                        {actionError && <p className="auth__error" role="alert">{actionError}</p>}

                        {category && (
                            <>
                                <h2 className="bk-section">{CATEGORY[category].title} · {campusName(campus)}</h2>

                                {list.length === 0 ? (
                                    <p className="bk-empty">No facilities have been added here yet.</p>
                                ) : (
                                    <ul className="adm-list">
                                        {list.map((f) => (
                                            <li key={f.id} className="adm-fac">
                                                <div className="adm-fac__body">
                                                    <strong>{f.name}</strong>
                                                    <small>
                                                        Student/Staff: {Number(f.studentPrice).toFixed(0)} EGP · External: {Number(f.guestPrice).toFixed(0)} EGP
                                                    </small>
                                                    <small className={f.venueState === 'OPEN' ? 'adm-ok' : 'adm-off'}>
                                                        {NOTES[f.venueState] ?? String(f.venueState).replace('_', ' ')}
                                                    </small>
                                                </div>

                                                <div className={`adm-seg${busy === f.id ? ' adm-seg--busy' : ''}`}>
                                                    {STATES.map((s) => (
                                                        <button
                                                            key={s.value}
                                                            type="button"
                                                            className={`adm-seg__btn${f.venueState === s.value ? ' adm-seg__btn--on' : ''}`}
                                                            disabled={busy === f.id || f.venueState === s.value}
                                                            onClick={() => setState(f, s.value)}
                                                        >
                                                            {s.label}
                                                        </button>
                                                    ))}
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </>
                        )}
                    </>
                )}
            </main>

            <Footer />
        </div>
    );
}