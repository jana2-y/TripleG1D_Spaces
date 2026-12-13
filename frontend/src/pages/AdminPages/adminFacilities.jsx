import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Plus, Pencil, Trash2, Image as ImageIcon } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import Modal from '../../components/Modal';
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

// Sports Facilities and Event Halls do NOT have Building / Floor / Room.
// Every other category REQUIRES Building, Floor, AND Room.
const NO_LOCATION_CATEGORIES = new Set(['sport', 'events']);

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

    // Lock body scroll only if needed (Modal handles its own scroll lock & Escape key)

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
        const requiresLoc = !NO_LOCATION_CATEGORIES.has(cat);
        // building, floor and room are stored on the facility, or parsed from location text for older venues
        const m = /Building\s+([A-Z0-9]+)\s*·\s*([^·]+)(?:\s*·\s*(.+))?/i.exec(f.location || '');
        const building = requiresLoc ? (f.building || m?.[1] || '') : '';
        const matchedFloorEntry = Object.entries(FLOOR_LABELS).find(
            ([, lbl]) => lbl.toLowerCase() === String(m?.[2] || '').trim().toLowerCase()
        );
        const floor = requiresLoc ? String(f.floor ?? matchedFloorEntry?.[0] ?? '') : '';
        const room = requiresLoc ? (f.room || m?.[3]?.trim() || '') : '';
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
        const requiresLocation = Boolean(cat) && !NO_LOCATION_CATEGORIES.has(cat);
        const isFree = FREE_CATEGORIES.has(cat);
        const cleanRoom = (editForm.room || '').trim();

        if (requiresLocation) {
            const missing = [];
            if (!editForm.building) missing.push('Building');
            if (!editForm.floor) missing.push('Floor');
            if (!cleanRoom) missing.push('Room');
            if (missing.length > 0) {
                return setEditError(`${missing.join(', ')} ${missing.length === 1 ? 'is' : 'are'} required for ${CATEGORY[cat]?.title || cat}.`);
            }
        }

        const prices = isFree
            ? [0, 0, 0, 0]
            : [editForm.price, editForm.guestPrice, editForm.price2, editForm.guestPrice2].map(Number);
        if (prices.some((p) => !(p >= 0))) {
            return setEditError('Prices cannot be negative.');
        }
        const [sp, gp, sp2, gp2] = prices;
        const floorLabel = FLOOR_LABELS[editForm.floor] ?? editForm.floor ?? '';
        const location = requiresLocation
            ? [`Building ${editForm.building}`, floorLabel, cleanRoom].filter(Boolean).join(' · ')
            : `${campusName(editForm.campus)} Campus`;

        setSavingEdit(true);
        try {
            const payload = {
                name: editForm.name.trim(),
                campus: editForm.campus,
                category: cat,
                sportType: CATEGORY[cat]?.title || cat,
                location,
                building: requiresLocation ? editForm.building : null,
                floor: requiresLocation ? editForm.floor : null,
                room: requiresLocation ? cleanRoom : null,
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

            {/* Edit Facility Modal (restored Jana's Modal component & theme) */}
            <Modal
                open={Boolean(editing)}
                title={editing ? `Edit Facility — ${editing.name}` : 'Edit Facility'}
                maxWidth="48rem"
                onClose={() => !savingEdit && handleCloseEdit()}
            >
                {editing && (
                    <form className="xmodal__form" onSubmit={handleSaveEdit}>
                        {(() => {
                            const ef = editForm;
                            const seta = (k) => (e) => setEditForm((f) => ({ ...f, [k]: e.target.value }));
                            const cats = CAMPUS_CATEGORIES[ef.campus] ?? [];
                            const requiresLocation = Boolean(ef.category) && !NO_LOCATION_CATEGORIES.has(ef.category);
                            const hasCapacity = !NO_CAPACITY.has(ef.category);
                            const isFree = FREE_CATEGORIES.has(ef.category);
                            const currency = ef.campus === 'BERLIN' ? 'EUR' : 'EGP';
                            const campusBuildings = buildingsOf(ef.campus);
                            const buildingFloors = ef.building ? floorsOf(ef.campus, ef.building) : [];
                            const pickCampus = (e) => {
                                const v = e.target.value;
                                setEditError(null);
                                setEditForm((f) => ({
                                    ...f,
                                    campus: v,
                                    category: (CAMPUS_CATEGORIES[v] ?? []).includes(f.category) ? f.category : (CAMPUS_CATEGORIES[v]?.[0] ?? f.category),
                                    building: '',
                                    floor: '',
                                    room: '',
                                }));
                            };
                            const pickCategory = (e) => {
                                const nextCat = e.target.value;
                                setEditError(null);
                                setEditForm((f) => ({
                                    ...f,
                                    category: nextCat,
                                    ...(NO_LOCATION_CATEGORIES.has(nextCat) ? { building: '', floor: '', room: '' } : {}),
                                }));
                            };
                            return (
                                <>
                                    <section className="coach-card">
                                        <h2>Facility picture</h2>
                                        <ImageUpload value={editImage} onChange={setEditImage} onError={setEditError} />
                                    </section>

                                    <section className="coach-card">
                                        <h2>Details</h2>
                                        <div className="coach-grid">
                                            <Field label="Campus" htmlFor="ef-campus">
                                                <SelectInput id="ef-campus" value={ef.campus} onChange={pickCampus}>
                                                    {CAMPUSES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                                                </SelectInput>
                                            </Field>
                                            <Field label="Category" htmlFor="ef-cat">
                                                <SelectInput id="ef-cat" value={ef.category} onChange={pickCategory}>
                                                    {cats.map((k) => <option key={k} value={k}>{CATEGORY[k]?.title || k}</option>)}
                                                </SelectInput>
                                            </Field>

                                            {requiresLocation && (
                                                <>
                                                    <Field label="Building" htmlFor="ef-building">
                                                        <SelectInput id="ef-building" value={ef.building || ''}
                                                            onChange={(e) => {
                                                                setEditError(null);
                                                                setEditForm((f) => ({ ...f, building: e.target.value, floor: '' }));
                                                            }}>
                                                            <option value="">Select building</option>
                                                            {campusBuildings.map((b) => <option key={b} value={b}>Building {b}</option>)}
                                                        </SelectInput>
                                                    </Field>
                                                    <Field label="Floor" htmlFor="ef-floor">
                                                        <SelectInput id="ef-floor" value={ef.floor || ''}
                                                            onChange={(e) => {
                                                                setEditError(null);
                                                                setEditForm((f) => ({ ...f, floor: e.target.value }));
                                                            }}>
                                                            <option value="">{ef.building ? 'Select floor' : 'Select building first'}</option>
                                                            {buildingFloors.map((fl) => <option key={fl.value} value={fl.value}>{fl.label}</option>)}
                                                        </SelectInput>
                                                    </Field>
                                                    <Field label="Room" htmlFor="ef-room">
                                                        <TextInput id="ef-room" required placeholder="e.g. Room 3.12" value={ef.room || ''} onChange={seta('room')} />
                                                    </Field>
                                                </>
                                            )}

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

                        <div className="xmodal__actions">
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
                )}
            </Modal>

            {/* Delete Confirmation Modal */}
            <Modal
                open={Boolean(deleting)}
                title="Delete Facility?"
                maxWidth="28rem"
                onClose={() => !deletingBusy && setDeleting(null)}
            >
                {deleting && (
                    <div className="xmodal__form">
                        <p className="xmodal__text" style={{ margin: 0 }}>
                            Are you sure you want to permanently delete <strong>{deleting.name}</strong> ({campusName(deleting.campus)})?
                            All associated schedule slots, waitlists, tasks, and bookings for this facility will also be removed.
                        </p>

                        <div className="xmodal__actions">
                            <button
                                type="button"
                                className="btn btn--white"
                                disabled={deletingBusy}
                                onClick={() => setDeleting(null)}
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
                )}
            </Modal>
        </div>
    );
}