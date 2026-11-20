import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Plus, Pencil, Trash2, Image as ImageIcon, MapPin, Users, X } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import ImageUpload from '../../components/ImageUpload';
import CampusCategoryPicker from '../../components/CampusCategoryPicker';
import { Field, TextInput, SelectInput } from '../../components/AuthLayout';
import { useAsync } from '../../hooks/useAsync';
import { getCurrentUser } from '../../api/users';
import { getOperationsAnalytics, updateVenueState, updateFacility, deleteFacility } from '../../api/operations';
import { CAMPUSES, CATEGORY, CAMPUS_CATEGORIES, campusName, categoryOf } from '../../utils/campusCategories';
import '../../styles/account.css';
import '../../styles/coach.css';
import '../../styles/login.css';
import '../../styles/admin.css';

const STATES = [
    { value: 'OPEN', label: 'Open' },
    { value: 'MAINTENANCE', label: 'Closed' },
    { value: 'EVENT', label: 'Event' },
    { value: 'TOURNAMENT', label: 'Tournament' },
    { value: 'EXAM_HALL', label: 'Exam Hall' },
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

    const [facilities, setFacilities] = useState([]);
    const [campus, setCampus] = useState('GIU');
    const [category, setCategory] = useState(null);
    const [busy, setBusy] = useState(null);
    const [notice, setNotice] = useState(null);
    const [actionError, setActionError] = useState(null);

    // Edit modal state (strictly controlled only by Edit, Save, Cancel, or X buttons)
    const [editing, setEditing] = useState(null);
    const [editForm, setEditForm] = useState({});
    const [editImage, setEditImage] = useState('');
    const [editError, setEditError] = useState(null);
    const [savingEdit, setSavingEdit] = useState(false);

    // Delete modal state
    const [deleting, setDeleting] = useState(null);
    const [deletingBusy, setDeletingBusy] = useState(false);

    // Sync local facilities list when analytics data loads
    useEffect(() => {
        if (Array.isArray(ops?.facilityHealthTracker)) {
            setFacilities(ops.facilityHealthTracker);
        }
    }, [ops]);

    // Lock body scroll while Edit or Delete modal is open
    useEffect(() => {
        if (!editing && !deleting) return;
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = prev;
        };
    }, [editing, deleting]);

    // Show facilities for the selected campus; if a category is picked, filter by that category
    const list = useMemo(() => {
        const inCampus = facilities.filter((f) => f.campus === campus);
        if (!category) return inCampus;
        return inCampus.some((f) => categoryOf(f))
            ? inCampus.filter((f) => categoryOf(f) === category)
            : inCampus;
    }, [facilities, campus, category]);

    // 1. Status Toggle (Open / Closed / Event / Tournament / Exam Hall) — ONLY updates status, never opens Edit modal
    const handleStatusToggle = async (e, f, nextState) => {
        e.preventDefault();
        e.stopPropagation();
        if (f.venueState === nextState || busy === f.id) return;

        setNotice(null);
        setActionError(null);
        setBusy(f.id);

        const prevFacilities = facilities;
        setFacilities((prev) =>
            prev.map((item) => (item.id === f.id ? { ...item, venueState: nextState } : item))
        );

        try {
            if (window.TripleG1D_API?.updateFacility) {
                await window.TripleG1D_API.updateFacility(f.id, {
                    venueState: nextState,
                    announcement: `Admin set state to ${nextState}`,
                });
            } else {
                await updateVenueState(f.id, nextState, `Admin set state to ${nextState}`);
            }
            const label = STATES.find((s) => s.value === nextState)?.label.toLowerCase() || nextState;
            setNotice(`${f.name} is now ${label}.`);
        } catch (err) {
            setFacilities(prevFacilities);
            setActionError(err.message);
        } finally {
            setBusy(null);
        }
    };

    // 2. Open Edit Facility Modal
    const handleOpenEdit = (e, f) => {
        e.preventDefault();
        e.stopPropagation();
        setEditError(null);
        setNotice(null);
        setActionError(null);
        setEditImage(f.imageUrl || f.image || '');
        setEditForm({
            name: f.name || '',
            campus: f.campus || 'GIU',
            category: categoryOf(f) || f.category || 'sport',
            sportType: f.sportType || f.category || 'Sports',
            location: f.location || `${f.campus} Campus`,
            capacity: String(f.capacity ?? 20),
            venueState: f.venueState || 'OPEN',
            description: f.description || f.announcement || '',
            rules: f.rules || '',
            studentPrice: String(Number(f.studentPrice ?? 0)),
            guestPrice: String(Number(f.guestPrice ?? f.externalPrice ?? 0)),
            peakSurcharge: String(Number(f.peakSurcharge ?? 50)),
        });
        setEditing(f);
    };

    const handleCloseEdit = (e) => {
        if (e) {
            e.preventDefault();
            e.stopPropagation();
        }
        if (savingEdit) return;
        setEditing(null);
        setEditError(null);
    };

    const handleSaveEdit = async (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!editing) return;
        setEditError(null);
        setNotice(null);

        if (!editForm.name.trim()) {
            return setEditError('Facility name is required.');
        }
        const sp = Number(editForm.studentPrice);
        const gp = Number(editForm.guestPrice);
        if (!(sp >= 0) || !(gp >= 0)) {
            return setEditError('Prices cannot be negative.');
        }

        setSavingEdit(true);
        try {
            const payload = {
                name: editForm.name.trim(),
                campus: editForm.campus,
                category: editForm.category,
                sportType: editForm.sportType.trim() || editForm.category,
                location: editForm.location.trim(),
                capacity: Number(editForm.capacity || 20),
                venueState: editForm.venueState,
                description: editForm.description.trim(),
                rules: editForm.rules.trim(),
                imageUrl: editImage || null,
                image: editImage || null,
                studentPrice: sp,
                staffPrice: sp,
                guestPrice: gp,
                externalPrice: gp,
                peakSurcharge: Number(editForm.peakSurcharge || 0),
            };

            const res = window.TripleG1D_API?.updateFacility
                ? await window.TripleG1D_API.updateFacility(editing.id, payload)
                : await updateFacility(editing.id, payload);

            const updatedRecord = res?.facility || res?.data || { ...editing, ...payload };

            setFacilities((prev) =>
                prev.map((item) => (item.id === editing.id ? { ...item, ...payload, ...updatedRecord } : item))
            );
            setNotice(`Updated facility "${editForm.name.trim()}".`);
            setEditing(null);
        } catch (err) {
            setEditError(err.message);
        } finally {
            setSavingEdit(false);
        }
    };

    // 3. Delete Facility Modal
    const handleOpenDelete = (e, f) => {
        e.preventDefault();
        e.stopPropagation();
        setNotice(null);
        setActionError(null);
        setDeleting(f);
    };

    const handleConfirmDelete = async (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!deleting) return;
        setNotice(null);
        setActionError(null);
        setDeletingBusy(true);
        try {
            if (window.TripleG1D_API?.deleteFacility) {
                await window.TripleG1D_API.deleteFacility(deleting.id);
            } else {
                await deleteFacility(deleting.id);
            }
            const removedId = deleting.id;
            const removedName = deleting.name;
            setFacilities((prev) => prev.filter((item) => item.id !== removedId));
            setNotice(`Deleted facility "${removedName}".`);
            setDeleting(null);
        } catch (err) {
            setActionError(err.message);
            setDeleting(null);
        } finally {
            setDeletingBusy(false);
        }
    };

    const failed = userError || error;
    const initialLoading = (userLoading && !user) || (loading && !ops);
    const retry = () => { reloadUser(); reload(); };

    return (
        <div className="acct adm">
            <Header user={user} homePath="/admin/home" />

            <main className="container acct__main">

                <div className="adm-head">
                    <div>
                        <h1 className="acct__title">Manage Facilities</h1>
                        <p className="acct__sub">Add, edit, delete, or change the live status of campus facilities.</p>
                    </div>
                    <Link to="/admin/facilities/new" className="btn btn--maroon"><Plus size={16} /> Add Facility</Link>
                </div>

                {initialLoading || failed ? (
                    <PageStatus loading={initialLoading} error={failed} onRetry={retry} />
                ) : (
                    <>
                        <CampusCategoryPicker
                            campus={campus}
                            category={category}
                            onCampus={(v) => { setCampus(v); setCategory(null); }}
                            onCategory={(v) => setCategory((prev) => (prev === v ? null : v))}
                        />

                        {notice && (
                            <p className="auth__notice" role="status" style={{ display: 'flex', alignItems: 'center', gap: '.45rem' }}>
                                <CheckCircle2 size={18} /> {notice}
                            </p>
                        )}
                        {actionError && <p className="auth__error" role="alert">{actionError}</p>}

                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                            <h2 className="bk-section" style={{ margin: 0 }}>
                                {category ? `${CATEGORY[category]?.title} · ${campusName(campus)}` : `All Facilities · ${campusName(campus)}`} ({list.length})
                            </h2>
                            {category && (
                                <button
                                    type="button"
                                    className="btn btn--sand"
                                    style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setCategory(null);
                                    }}
                                >
                                    Show all in {campusName(campus)}
                                </button>
                            )}
                        </div>

                        {list.length === 0 ? (
                            <p className="bk-empty">No facilities have been added here yet.</p>
                        ) : (
                            <ul className="adm-list">
                                {list.map((f) => {
                                    const photo = f.imageUrl || f.image;
                                    const catKey = categoryOf(f);
                                    const catLabel = (catKey && CATEGORY[catKey]?.title) || f.sportType || f.category || 'Facility';

                                    return (
                                        <li key={f.id} className="adm-fac">
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', flex: 1, minWidth: '16rem' }}>
                                                <div
                                                    style={{
                                                        width: '4.5rem',
                                                        height: '3.4rem',
                                                        borderRadius: '0.6rem',
                                                        overflow: 'hidden',
                                                        background: 'var(--sand)',
                                                        border: '1px solid var(--border)',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        flexShrink: 0,
                                                    }}
                                                >
                                                    {photo ? (
                                                        <img
                                                            src={photo}
                                                            alt={f.name}
                                                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                                        />
                                                    ) : (
                                                        <ImageIcon size={22} style={{ color: 'var(--muted)' }} />
                                                    )}
                                                </div>

                                                <div className="adm-fac__body">
                                                    <strong>
                                                        {f.name}{' '}
                                                        <span className="acct-chip" style={{ marginLeft: '0.35rem' }}>
                                                            {catLabel}
                                                        </span>
                                                    </strong>
                                                    <small style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center' }}>
                                                        <span><MapPin size={12} style={{ verticalAlign: '-1px' }} /> {f.location || campusName(f.campus)}</span>
                                                        <span>·</span>
                                                        <span><Users size={12} style={{ verticalAlign: '-1px' }} /> Capacity: {f.capacity ?? 20}</span>
                                                        <span>·</span>
                                                        <span>
                                                            Student/Staff: <b>{Number(f.studentPrice).toFixed(0)} EGP</b> · External: <b>{Number(f.guestPrice ?? f.externalPrice ?? 0).toFixed(0)} EGP</b>
                                                        </span>
                                                    </small>
                                                    {f.description && (
                                                        <small style={{ color: 'var(--muted)' }}>{f.description}</small>
                                                    )}
                                                    <small className={f.venueState === 'OPEN' ? 'adm-ok' : 'adm-off'}>
                                                        {NOTES[f.venueState] ?? String(f.venueState).replace('_', ' ')}
                                                    </small>
                                                </div>
                                            </div>

                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                                                <div
                                                    className={`adm-seg${busy === f.id ? ' adm-seg--busy' : ''}`}
                                                    onClick={(e) => e.stopPropagation()}
                                                >
                                                    {STATES.map((s) => (
                                                        <button
                                                            key={s.value}
                                                            type="button"
                                                            className={`adm-seg__btn${f.venueState === s.value ? ' adm-seg__btn--on' : ''}`}
                                                            disabled={busy === f.id || f.venueState === s.value}
                                                            onClick={(e) => handleStatusToggle(e, f, s.value)}
                                                        >
                                                            {s.label}
                                                        </button>
                                                    ))}
                                                </div>

                                                <div style={{ display: 'flex', gap: '0.4rem' }} onClick={(e) => e.stopPropagation()}>
                                                    <button
                                                        type="button"
                                                        className="btn btn--sand"
                                                        style={{ padding: '0.45rem 0.75rem', fontSize: '0.8rem' }}
                                                        onClick={(e) => handleOpenEdit(e, f)}
                                                    >
                                                        <Pencil size={14} /> Edit
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="btn btn--danger"
                                                        style={{ padding: '0.45rem 0.75rem', fontSize: '0.8rem' }}
                                                        onClick={(e) => handleOpenDelete(e, f)}
                                                    >
                                                        <Trash2 size={14} /> Delete
                                                    </button>
                                                </div>
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </>
                )}
            </main>

            <Footer />

            {/* Dedicated Standalone Edit Facility Modal — stays open until Save Changes, Cancel, or X is clicked */}
            {editing && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="edit-facility-modal-title"
                    style={{
                        position: 'fixed',
                        inset: 0,
                        zIndex: 9999,
                        background: 'rgba(20, 12, 14, 0.62)',
                        backdropFilter: 'blur(3px)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '1.25rem',
                    }}
                    onClick={(e) => e.stopPropagation()}
                >
                    <div
                        style={{
                            width: 'min(100%, 44rem)',
                            maxHeight: '90vh',
                            overflowY: 'auto',
                            background: 'var(--surface, #fff)',
                            border: '1px solid var(--border, #e5ddd7)',
                            borderRadius: '1.15rem',
                            boxShadow: '0 24px 60px rgba(0, 0, 0, 0.28)',
                            padding: '1.35rem 1.5rem',
                            display: 'grid',
                            gap: '1rem',
                        }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
                            <div>
                                <h2 id="edit-facility-modal-title" style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800 }}>
                                    Edit Facility — {editing.name}
                                </h2>
                                <small style={{ color: 'var(--muted)' }}>
                                    Update any attribute below and click Save Changes to apply.
                                </small>
                            </div>
                            <button
                                type="button"
                                className="xmodal__close"
                                disabled={savingEdit}
                                onClick={handleCloseEdit}
                                aria-label="Close edit modal"
                            >
                                <X size={18} />
                            </button>
                        </header>

                        <form className="xmodal__form" onSubmit={handleSaveEdit} style={{ display: 'grid', gap: '0.9rem' }}>
                            <Field label="Facility Photo" htmlFor="ef-img">
                                <ImageUpload value={editImage} onChange={setEditImage} onError={setEditError} />
                            </Field>

                            <div className="coach-grid">
                                <Field label="Facility Name" htmlFor="ef-name">
                                    <TextInput
                                        id="ef-name"
                                        required
                                        value={editForm.name}
                                        onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                                    />
                                </Field>
                                <Field label="Campus" htmlFor="ef-campus">
                                    <SelectInput
                                        id="ef-campus"
                                        value={editForm.campus}
                                        onChange={(e) => setEditForm((f) => ({ ...f, campus: e.target.value }))}
                                    >
                                        {CAMPUSES.map((c) => (
                                            <option key={c.value} value={c.value}>{c.label}</option>
                                        ))}
                                    </SelectInput>
                                </Field>
                                <Field label="Category" htmlFor="ef-cat">
                                    <SelectInput
                                        id="ef-cat"
                                        value={editForm.category}
                                        onChange={(e) => setEditForm((f) => ({ ...f, category: e.target.value }))}
                                    >
                                        {(CAMPUS_CATEGORIES[editForm.campus] || Object.keys(CATEGORY)).map((key) => (
                                            <option key={key} value={key}>{CATEGORY[key]?.title || key}</option>
                                        ))}
                                    </SelectInput>
                                </Field>
                                <Field label="Sport / Facility Type" htmlFor="ef-sport">
                                    <TextInput
                                        id="ef-sport"
                                        value={editForm.sportType}
                                        onChange={(e) => setEditForm((f) => ({ ...f, sportType: e.target.value }))}
                                    />
                                </Field>
                                <Field label="Exact Location" htmlFor="ef-loc">
                                    <TextInput
                                        id="ef-loc"
                                        value={editForm.location}
                                        onChange={(e) => setEditForm((f) => ({ ...f, location: e.target.value }))}
                                    />
                                </Field>
                                <Field label="Capacity" htmlFor="ef-cap">
                                    <TextInput
                                        id="ef-cap"
                                        type="number"
                                        min="1"
                                        value={editForm.capacity}
                                        onChange={(e) => setEditForm((f) => ({ ...f, capacity: e.target.value }))}
                                    />
                                </Field>
                                <Field label="Student & Staff Price (EGP)" htmlFor="ef-sp">
                                    <TextInput
                                        id="ef-sp"
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        required
                                        value={editForm.studentPrice}
                                        onChange={(e) => setEditForm((f) => ({ ...f, studentPrice: e.target.value }))}
                                    />
                                </Field>
                                <Field label="External User Price (EGP)" htmlFor="ef-gp">
                                    <TextInput
                                        id="ef-gp"
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        required
                                        value={editForm.guestPrice}
                                        onChange={(e) => setEditForm((f) => ({ ...f, guestPrice: e.target.value }))}
                                    />
                                </Field>
                                <Field label="Peak Surcharge (EGP)" htmlFor="ef-peak">
                                    <TextInput
                                        id="ef-peak"
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={editForm.peakSurcharge}
                                        onChange={(e) => setEditForm((f) => ({ ...f, peakSurcharge: e.target.value }))}
                                    />
                                </Field>
                                <Field label="Venue Status" htmlFor="ef-state">
                                    <SelectInput
                                        id="ef-state"
                                        value={editForm.venueState}
                                        onChange={(e) => setEditForm((f) => ({ ...f, venueState: e.target.value }))}
                                    >
                                        {STATES.map((s) => (
                                            <option key={s.value} value={s.value}>{s.label}</option>
                                        ))}
                                    </SelectInput>
                                </Field>
                            </div>

                            <Field label="Description" htmlFor="ef-desc">
                                <textarea
                                    id="ef-desc"
                                    className="auth-input coach-textarea"
                                    rows={3}
                                    value={editForm.description}
                                    onChange={(e) => setEditForm((f) => ({ ...f, description: e.target.value }))}
                                />
                            </Field>

                            <Field label="Rules & Guidelines (one per line)" htmlFor="ef-rules">
                                <textarea
                                    id="ef-rules"
                                    className="auth-input coach-textarea"
                                    rows={3}
                                    value={editForm.rules}
                                    onChange={(e) => setEditForm((f) => ({ ...f, rules: e.target.value }))}
                                />
                            </Field>

                            {editError && <p className="auth__error" role="alert">{editError}</p>}

                            <div className="xmodal__actions" style={{ marginTop: '0.25rem' }}>
                                <button
                                    type="button"
                                    className="btn btn--white"
                                    disabled={savingEdit}
                                    onClick={handleCloseEdit}
                                >
                                    Cancel
                                </button>
                                <button type="submit" className="btn btn--maroon" disabled={savingEdit}>
                                    {savingEdit ? 'Saving…' : 'Save Changes'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Dedicated Standalone Delete Confirmation Modal */}
            {deleting && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="delete-facility-modal-title"
                    style={{
                        position: 'fixed',
                        inset: 0,
                        zIndex: 9999,
                        background: 'rgba(20, 12, 14, 0.62)',
                        backdropFilter: 'blur(3px)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '1.25rem',
                    }}
                    onClick={(e) => e.stopPropagation()}
                >
                    <div
                        style={{
                            width: 'min(100%, 28rem)',
                            background: 'var(--surface, #fff)',
                            border: '1px solid var(--border, #e5ddd7)',
                            borderRadius: '1.15rem',
                            boxShadow: '0 24px 60px rgba(0, 0, 0, 0.28)',
                            padding: '1.35rem 1.5rem',
                            display: 'grid',
                            gap: '1rem',
                        }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
                            <h2 id="delete-facility-modal-title" style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>
                                Delete Facility?
                            </h2>
                            <button
                                type="button"
                                className="xmodal__close"
                                disabled={deletingBusy}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setDeleting(null);
                                }}
                                aria-label="Close delete modal"
                            >
                                <X size={18} />
                            </button>
                        </header>

                        <p className="xmodal__text" style={{ margin: 0 }}>
                            Are you sure you want to permanently delete <strong>{deleting.name}</strong> ({campusName(deleting.campus)})?
                            All associated schedule slots, waitlists, tasks, and bookings for this facility will also be removed.
                        </p>

                        <div className="xmodal__actions">
                            <button
                                type="button"
                                className="btn btn--white"
                                disabled={deletingBusy}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setDeleting(null);
                                }}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                className="btn btn--danger"
                                disabled={deletingBusy}
                                onClick={handleConfirmDelete}
                            >
                                {deletingBusy ? 'Deleting…' : 'Delete Facility'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
