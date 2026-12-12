import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Plus, Pencil, Trash2, Image as ImageIcon, X } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import ImageUpload from '../../components/ImageUpload';
import CampusCategoryPicker from '../../components/CampusCategoryPicker';
import { Field, TextInput, SelectInput } from '../../components/AuthLayout';
import { useAsync } from '../../hooks/useAsync';
import { getCurrentUser } from '../../api/users';
import { getOperationsAnalytics, updateVenueState, updateFacility, deleteFacility } from '../../api/operations';
import {
    CAMPUSES, CATEGORY, CAMPUS_CATEGORIES, campusName, categoryOf,
    FLOOR_LABELS, buildingsOf, floorsOf, NO_CAPACITY, FREE_CATEGORIES,
} from '../../utils/campusCategories';
import '../../styles/account.css';
import '../../styles/coach.css';
import '../../styles/login.css';
import '../../styles/admin.css';
import { notify } from '../../utils/notify';

const STATES = [
    { value: 'OPEN', label: 'Open' },
    { value: 'MAINTENANCE', label: 'Closed' },
    { value: 'EVENT', label: 'Event' },
    { value: 'TOURNAMENT', label: 'Tournament' },
];

const NOTES = {
    OPEN: 'Open for all users',
    MAINTENANCE: 'Closed for all users',
    EVENT: 'Reserved for event',
    TOURNAMENT: 'Reserved for tournament',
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

    // the green / red message goes away by itself after 5 seconds
    useEffect(() => {
        if (!notice && !actionError) return undefined;
        const t = setTimeout(() => { setNotice(null); setActionError(null); }, 5000);
        return () => clearTimeout(t);
    }, [notice, actionError]);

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
        const cat = categoryOf(f) || 'sport';
        // building, floor and room are stored on the facility, or parsed from location text for older venues
        const m = /Building\s+([A-Z0-9]+)\s*·\s*([^·]+)(?:\s*·\s*(.+))?/i.exec(f.location || '');
        const building = f.building || m?.[1] || '';
        const matchedFloorEntry = Object.entries(FLOOR_LABELS).find(
            ([, lbl]) => lbl.toLowerCase() === String(m?.[2] || '').trim().toLowerCase()
        );
        const floor = String(f.floor ?? matchedFloorEntry?.[0] ?? '');
        const room = f.room || m?.[3]?.trim() || '';
        const n = (v) => (v === undefined || v === null ? '' : String(Number(v)));
        setEditForm({
            name: f.name || '',
            campus: f.campus || 'GIU',
            category: cat,
            building,
            floor,
            room,
            capacity: String(f.capacity ?? 20),
            venueState: f.venueState || 'OPEN',
            description: f.description || f.announcement || '',
            rules: f.rules || '',
            price: n(f.studentPrice ?? f.staffPrice ?? 0),
            guestPrice: n(f.guestPrice ?? f.externalPrice ?? 0),
            price2: n(f.twoSlotStudentPrice ?? f.twoSlotStaffPrice ?? 0),
            guestPrice2: n(f.twoSlotGuestPrice ?? f.twoSlotExternalPrice ?? 0),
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
        const cat = editForm.category;
        const isFree = FREE_CATEGORIES.has(cat);
        const prices = isFree
            ? [0, 0, 0, 0]
            : [editForm.price, editForm.guestPrice, editForm.price2, editForm.guestPrice2].map(Number);
        if (prices.some((p) => !(p >= 0))) {
            return setEditError('Prices cannot be negative.');
        }
        const [sp, gp, sp2, gp2] = prices;
        const floorLabel = FLOOR_LABELS[editForm.floor] ?? editForm.floor ?? '';
        const cleanRoom = (editForm.room || '').trim();
        const locParts = [
            editForm.building ? `Building ${editForm.building}` : '',
            floorLabel,
            cleanRoom,
        ].filter(Boolean);

        setSavingEdit(true);
        try {
            const payload = {
                name: editForm.name.trim(),
                campus: editForm.campus,
                category: cat,
                sportType: CATEGORY[cat]?.title || cat,
                location: locParts.length > 0 ? locParts.join(' · ') : `${campusName(editForm.campus)} Campus`,
                building: editForm.building || null,
                floor: editForm.floor || null,
                room: cleanRoom || null,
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
                peakSurcharge: 0,
                isFree,
                twoSlotStudentPrice: sp2,
                twoSlotStaffPrice: sp2,
                twoSlotGuestPrice: gp2,
                twoSlotExternalPrice: gp2,
            };

            const res = window.TripleG1D_API?.updateFacility
                ? await window.TripleG1D_API.updateFacility(editing.id, payload)
                : await updateFacility(editing.id, payload);

            const updatedRecord = res?.facility || res?.data || { ...editing, ...payload };

            setFacilities((prev) =>
                prev.map((item) => (item.id === editing.id ? { ...item, ...payload, ...updatedRecord } : item))
            );
            setNotice(`Updated facility "${editForm.name.trim()}".`);
            notify({ kind: 'info', title: 'Facility updated', text: `${editForm.name.trim()} was edited.`, to: '/admin/facilities' });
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
            notify({ kind: 'warn', title: 'Facility deleted', text: `${removedName} was deleted.`, to: '/admin/facilities' });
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
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', flex: 1, minWidth: 0 }}>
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
                                                        {f.name}
                                                        {!category && (
                                                            <span className="acct-chip" style={{ marginLeft: '0.6rem' }}>
                                                                {catLabel}
                                                            </span>
                                                        )}
                                                    </strong>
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
                            width: 'min(100%, 48rem)',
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
                            {(() => {
                                const ef = editForm;
                                const seta = (k) => (e) => setEditForm((f) => ({ ...f, [k]: e.target.value }));
                                const cats = CAMPUS_CATEGORIES[ef.campus] ?? [];
                                const hasCapacity = !NO_CAPACITY.has(ef.category);
                                const isFree = FREE_CATEGORIES.has(ef.category);
                                const currency = ef.campus === 'BERLIN' ? 'EUR' : 'EGP';
                                const campusBuildings = buildingsOf(ef.campus);
                                const buildingFloors = ef.building
                                    ? floorsOf(ef.campus, ef.building)
                                    : Object.entries(FLOOR_LABELS).map(([value, label]) => ({ value, label }));
                                const pickCampus = (e) => {
                                    const v = e.target.value;
                                    setEditForm((f) => ({
                                        ...f,
                                        campus: v,
                                        category: (CAMPUS_CATEGORIES[v] ?? []).includes(f.category) ? f.category : (CAMPUS_CATEGORIES[v]?.[0] ?? f.category),
                                        building: '',
                                        floor: '',
                                    }));
                                };
                                return (
                                    <>
                                        <section className="coach-card">
                                            <h2>Facility picture</h2>
                                            <ImageUpload value={editImage} onChange={setEditImage} onError={setEditError} />
                                        </section>

                                        <section className="coach-card">
                                            <h2>Details &amp; Attributes</h2>
                                            <div className="coach-grid">
                                                <Field label="Campus" htmlFor="ef-campus">
                                                    <SelectInput id="ef-campus" value={ef.campus} onChange={pickCampus}>
                                                        {CAMPUSES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                                                    </SelectInput>
                                                </Field>
                                                <Field label="Category" htmlFor="ef-cat">
                                                    <SelectInput id="ef-cat" value={ef.category}
                                                        onChange={(e) => setEditForm((f) => ({ ...f, category: e.target.value, building: '', floor: '' }))}>
                                                        {cats.map((k) => <option key={k} value={k}>{CATEGORY[k]?.title || k}</option>)}
                                                    </SelectInput>
                                                </Field>

                                                <Field label="Building (Optional)" htmlFor="ef-building">
                                                    <SelectInput id="ef-building" value={ef.building || ''}
                                                        onChange={(e) => setEditForm((f) => ({ ...f, building: e.target.value, floor: '' }))}>
                                                        <option value="">None / Not applicable</option>
                                                        {campusBuildings.map((b) => <option key={b} value={b}>Building {b}</option>)}
                                                    </SelectInput>
                                                </Field>
                                                <Field label="Floor (Optional)" htmlFor="ef-floor">
                                                    <SelectInput id="ef-floor" value={ef.floor || ''} onChange={seta('floor')}>
                                                        <option value="">None / Not applicable</option>
                                                        {buildingFloors.map((fl) => <option key={fl.value} value={fl.value}>{fl.label}</option>)}
                                                    </SelectInput>
                                                </Field>
                                                <Field label="Room (Optional)" htmlFor="ef-room">
                                                    <TextInput id="ef-room" placeholder="e.g. Room 3.12" value={ef.room || ''} onChange={seta('room')} />
                                                </Field>

                                                <Field label="Facility name" htmlFor="ef-name">
                                                    <TextInput id="ef-name" required value={ef.name} onChange={seta('name')} />
                                                </Field>

                                                {hasCapacity && (
                                                    <Field label="Capacity" htmlFor="ef-cap">
                                                        <TextInput id="ef-cap" type="number" min="1" required value={ef.capacity} onChange={seta('capacity')} />
                                                    </Field>
                                                )}

                                                <Field label="Status" htmlFor="ef-state">
                                                    <SelectInput id="ef-state" value={ef.venueState} onChange={seta('venueState')}>
                                                        <option value="OPEN">Open (Visible for booking)</option>
                                                        <option value="MAINTENANCE">Closed / Maintenance</option>
                                                        <option value="EVENT">Reserved for Event</option>
                                                        <option value="TOURNAMENT">Reserved for Tournament</option>
                                                    </SelectInput>
                                                </Field>

                                                <div className="coach-span">
                                                    <Field label={`Description (${ef.description.length}/10000)`} htmlFor="ef-desc">
                                                        <textarea id="ef-desc" className="auth-input coach-textarea" rows={3} maxLength={10000}
                                                            value={ef.description} onChange={seta('description')} />
                                                    </Field>
                                                </div>
                                                <div className="coach-span">
                                                    <Field label={`Rules & guidelines, one per line (${ef.rules.length}/10000)`} htmlFor="ef-rules">
                                                        <textarea id="ef-rules" className="auth-input coach-textarea" rows={3} maxLength={10000}
                                                            value={ef.rules} onChange={seta('rules')} />
                                                    </Field>
                                                </div>
                                            </div>
                                        </section>

                                        {isFree ? (
                                            <section className="coach-card">
                                                <h2>Cost</h2>
                                                <button type="button" className="adm-free-pill" aria-pressed="true" disabled>Free</button>
                                                <p className="adm-note">
                                                    Users only reserve a visit to this space. No payment is taken, so you can see how many people booked.
                                                </p>
                                            </section>
                                        ) : (
                                            <>
                                                <section className="coach-card">
                                                    <h2>Price per slot (1 hour · {currency})</h2>
                                                    <div className="coach-grid">
                                                        <Field label="Student & staff price" htmlFor="ef-price">
                                                            <TextInput id="ef-price" type="number" min="0" step="0.01" required value={ef.price} onChange={seta('price')} />
                                                        </Field>
                                                        <Field label="External user price" htmlFor="ef-guest">
                                                            <TextInput id="ef-guest" type="number" min="0" step="0.01" required value={ef.guestPrice} onChange={seta('guestPrice')} />
                                                        </Field>
                                                    </div>
                                                </section>

                                                <section className="coach-card">
                                                    <h2>Price per 2 slots (2 hours · {currency})</h2>
                                                    <div className="coach-grid">
                                                        <Field label="Student & staff price" htmlFor="ef-price2">
                                                            <TextInput id="ef-price2" type="number" min="0" step="0.01" required value={ef.price2} onChange={seta('price2')} />
                                                        </Field>
                                                        <Field label="External user price" htmlFor="ef-guest2">
                                                            <TextInput id="ef-guest2" type="number" min="0" step="0.01" required value={ef.guestPrice2} onChange={seta('guestPrice2')} />
                                                        </Field>
                                                    </div>
                                                </section>
                                            </>
                                        )}
                                    </>
                                );
                            })()}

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