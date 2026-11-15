import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
    ShieldCheck, Gift, Wrench, Building2, CalendarCheck, Users, CheckCircle2, Plus, Trash2,
} from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import { Field, TextInput, SelectInput } from '../../components/AuthLayout';
import { useAsync } from '../../hooks/useAsync';
import { getCurrentUser } from '../../api/users';
import {
    getOperationsAnalytics,
    updateVenueState,
    createFacility,
    blockTournament,
    getAllUsers,
    updateUserAdmin,
} from '../../api/operations';
import { getEvents, createEvent, deleteEvent } from '../../api/events';
import '../../styles/account.css';
import '../../styles/coach.css';
import '../../styles/login.css';

const VENUE_STATES = ['OPEN', 'MAINTENANCE', 'TOURNAMENT', 'EXAM_HALL'];

export default function AdminHome() {
    const { data: user, loading: userLoading, error: userError, reload: reloadUser } = useAsync(getCurrentUser, null);
    const { data: ops, loading, error, reload: reloadOps } = useAsync(getOperationsAnalytics, null);
    const { data: usersList, reload: reloadUsers } = useAsync(getAllUsers, []);
    const { data: eventsList, reload: reloadEvents } = useAsync(getEvents, []);

    const [facForm, setFacForm] = useState({
        name: '', campus: 'GIU', category: 'Sports', studentPrice: '100', staffPrice: '150', guestPrice: '350',
    });
    const [blockForm, setBlockForm] = useState({
        facilityId: '', startDate: '', endDate: '', blockReason: 'Inter-University Championship',
    });
    const [eventForm, setEventForm] = useState({
        title: '', description: '', category: 'TOURNAMENT', categoryLabel: 'Tournament',
        campus: 'GIU', venue: 'GIU Padel Court 1', date: '', startTime: '14:00', endTime: '18:00',
        capacity: '32', entryFee: '0', prizePool: '5,000 EGP + Trophy',
    });

    const [busy, setBusy] = useState(null);
    const [notice, setNotice] = useState(null);
    const [actionError, setActionError] = useState(null);

    const fin = ops?.financialSummary ?? {};
    const summary = ops?.operationsSummary ?? {};
    const facilities = ops?.facilityHealthTracker ?? [];

    const handleVenueState = async (facilityId, state) => {
        setNotice(null);
        setActionError(null);
        setBusy(`fac-${facilityId}`);
        try {
            const res = await updateVenueState(facilityId, state, `Admin set state to ${state}`);
            setNotice(res?.message || `Facility updated to ${state}.`);
            reloadOps();
        } catch (err) {
            setActionError(err.message);
        } finally {
            setBusy(null);
        }
    };

    const handleAddFacility = async (e) => {
        e.preventDefault();
        setNotice(null);
        setActionError(null);
        setBusy('add-fac');
        try {
            const res = await createFacility(facForm);
            setNotice(res?.message || 'New campus facility created.');
            setFacForm({ name: '', campus: 'GIU', category: 'Sports', studentPrice: '100', staffPrice: '150', guestPrice: '350' });
            reloadOps();
        } catch (err) {
            setActionError(err.message);
        } finally {
            setBusy(null);
        }
    };

    const handleBlockTournament = async (e) => {
        e.preventDefault();
        setNotice(null);
        setActionError(null);
        const fid = blockForm.facilityId || facilities[0]?.id;
        if (!fid || !blockForm.startDate || !blockForm.endDate) {
            return setActionError('Please choose a facility and start/end dates.');
        }
        setBusy('block-tourney');
        try {
            const res = await blockTournament({ ...blockForm, facilityId: fid });
            setNotice(res?.message || 'Tournament block applied.');
            reloadOps();
        } catch (err) {
            setActionError(err.message);
        } finally {
            setBusy(null);
        }
    };

    const handleCreateEvent = async (e) => {
        e.preventDefault();
        setNotice(null);
        setActionError(null);
        setBusy('add-event');
        try {
            const res = await createEvent(eventForm);
            setNotice(`Published event "${res?.title || eventForm.title}"!`);
            setEventForm((f) => ({ ...f, title: '', description: '', date: '' }));
            reloadEvents();
            reloadOps();
        } catch (err) {
            setActionError(err.message);
        } finally {
            setBusy(null);
        }
    };

    const handleDeleteEvent = async (id) => {
        setNotice(null);
        setActionError(null);
        setBusy(`del-ev-${id}`);
        try {
            await deleteEvent(id);
            setNotice('Event removed.');
            reloadEvents();
            reloadOps();
        } catch (err) {
            setActionError(err.message);
        } finally {
            setBusy(null);
        }
    };

    const handleTopUpUser = async (u, amount = 250) => {
        setNotice(null);
        setActionError(null);
        setBusy(`user-${u.id}`);
        try {
            await updateUserAdmin(u.id, { addCredit: amount, clearBan: true });
            setNotice(`Added +${amount} EGP credit and cleared penalties for ${u.fullName}.`);
            reloadUsers();
            if (user && u.id === user.id) reloadUser();
        } catch (err) {
            setActionError(err.message);
        } finally {
            setBusy(null);
        }
    };

    const failed = userError || error;
    const retry = () => { reloadUser(); reloadOps(); reloadUsers(); reloadEvents(); };

    return (
        <div className="acct">
            <Header user={user} homePath="/admin/home" />

            <main className="container acct__main">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '1rem' }}>
                    <div>
                        <h1 className="acct__title">Executive Admin Console</h1>
                        <p className="acct__sub">
                            Multi-campus financial ledger, 20% maintenance fund split, venue state controls, and campus events.
                        </p>
                    </div>
                    <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                        <Link to="/admin/rewards" className="btn btn--maroon">
                            <Gift size={16} /> Manage Rewards
                        </Link>
                        <Link to="/facility/home" className="btn btn--sand">
                            <Wrench size={16} /> Facility Ops
                        </Link>
                    </div>
                </div>

                {userLoading || loading || failed ? (
                    <PageStatus loading={userLoading || loading} error={failed} onRetry={retry} />
                ) : (
                    <>
                        {/* Financial Ledger Hero */}
                        <section className="wallet-balance">
                            <span className="wallet-balance__icon"><ShieldCheck size={26} strokeWidth={1.8} /></span>
                            <div>
                                <p className="wallet-balance__label">Gross Booking Revenue</p>
                                <p className="wallet-balance__value">
                                    {Number(fin.grossRevenueEGP || 0).toFixed(2)} EGP
                                </p>
                            </div>
                            <div className="wallet-balance__side">
                                <span>20% Maintenance Cut: <b>{Number(fin.maintenanceFundCut20PercentEGP || 0).toFixed(2)} EGP</b></span>
                                <span>Net University Revenue: <b>{Number(fin.netUniversityRevenueEGP || 0).toFixed(2)} EGP</b></span>
                            </div>
                        </section>

                        <section className="acct-stats" aria-label="Platform metrics">
                            <div className="acct-stat"><b>{summary.totalUsers ?? usersList.length}</b><span>Registered Users</span></div>
                            <div className="acct-stat"><b>{facilities.length}</b><span>Active Facilities</span></div>
                            <div className="acct-stat"><b>{summary.totalPrograms ?? 0}</b><span>Training Programs</span></div>
                            <div className="acct-stat"><b>{eventsList.length}</b><span>Campus Events</span></div>
                        </section>

                        {notice && (
                            <p className="auth__notice" role="status" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                                <CheckCircle2 size={18} /> {notice}
                            </p>
                        )}
                        {actionError && <p className="auth__error" role="alert">{actionError}</p>}

                        <div className="acct-grid">
                            {/* Venue State Switcher + Add Facility */}
                            <section className="card">
                                <h2 className="acct-card__title"><Building2 size={19} style={{ verticalAlign: '-3px' }} /> Multi-Campus Facilities</h2>
                                <ul className="acct-list" style={{ marginBottom: '1.2rem' }}>
                                    {facilities.map((f) => (
                                        <li key={f.id} className="acct-row" style={{ flexWrap: 'wrap' }}>
                                            <div className="acct-row__body">
                                                <strong>{f.name} ({f.campus})</strong>
                                                <small>
                                                    Student: {Number(f.studentPrice).toFixed(0)} EGP · Guest: {Number(f.guestPrice).toFixed(0)} EGP · {f.hoursPlayed ?? 0}h played
                                                </small>
                                            </div>
                                            <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                                                {VENUE_STATES.map((st) => (
                                                    <button
                                                        key={st}
                                                        type="button"
                                                        className={`btn ${f.venueState === st ? 'btn--maroon' : 'btn--sand'}`}
                                                        style={{ padding: '0.3rem 0.55rem', fontSize: '0.73rem' }}
                                                        disabled={busy === `fac-${f.id}` || f.venueState === st}
                                                        onClick={() => handleVenueState(f.id, st)}
                                                    >
                                                        {st.replace('_', ' ')}
                                                    </button>
                                                ))}
                                            </div>
                                        </li>
                                    ))}
                                </ul>

                                <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '0.7rem' }}>Add New Facility</h3>
                                <form onSubmit={handleAddFacility} style={{ display: 'grid', gap: '0.7rem' }}>
                                    <div className="coach-grid">
                                        <Field label="Facility Name" htmlFor="af-name">
                                            <TextInput id="af-name" required value={facForm.name} onChange={(e) => setFacForm((f) => ({ ...f, name: e.target.value }))} />
                                        </Field>
                                        <Field label="Campus" htmlFor="af-campus">
                                            <SelectInput id="af-campus" value={facForm.campus} onChange={(e) => setFacForm((f) => ({ ...f, campus: e.target.value }))}>
                                                <option value="GIU">GIU</option>
                                                <option value="GUC">GUC</option>
                                                <option value="BERLIN">GIU Berlin</option>
                                            </SelectInput>
                                        </Field>
                                        <Field label="Student Price (EGP)" htmlFor="af-sp">
                                            <TextInput id="af-sp" type="number" required value={facForm.studentPrice} onChange={(e) => setFacForm((f) => ({ ...f, studentPrice: e.target.value }))} />
                                        </Field>
                                        <Field label="Guest Price (EGP)" htmlFor="af-gp">
                                            <TextInput id="af-gp" type="number" required value={facForm.guestPrice} onChange={(e) => setFacForm((f) => ({ ...f, guestPrice: e.target.value }))} />
                                        </Field>
                                    </div>
                                    <button type="submit" className="btn btn--maroon" disabled={busy === 'add-fac'}>
                                        <Plus size={16} /> {busy === 'add-fac' ? 'Creating…' : 'Create Facility'}
                                    </button>
                                </form>
                            </section>

                            {/* Tournament Block + Event Publishing */}
                            <div style={{ display: 'grid', gap: '1.25rem' }}>
                                <section className="card">
                                    <h2 className="acct-card__title"><CalendarCheck size={19} style={{ verticalAlign: '-3px' }} /> Publish Campus Event</h2>
                                    <form onSubmit={handleCreateEvent} style={{ display: 'grid', gap: '0.7rem' }}>
                                        <div className="coach-grid">
                                            <Field label="Event Title" htmlFor="ev-title">
                                                <TextInput id="ev-title" required value={eventForm.title} onChange={(e) => setEventForm((f) => ({ ...f, title: e.target.value }))} />
                                            </Field>
                                            <Field label="Campus" htmlFor="ev-campus">
                                                <SelectInput id="ev-campus" value={eventForm.campus} onChange={(e) => setEventForm((f) => ({ ...f, campus: e.target.value }))}>
                                                    <option value="GIU">GIU</option>
                                                    <option value="GUC">GUC</option>
                                                    <option value="BERLIN">GIU Berlin</option>
                                                </SelectInput>
                                            </Field>
                                            <Field label="Venue" htmlFor="ev-venue">
                                                <TextInput id="ev-venue" required value={eventForm.venue} onChange={(e) => setEventForm((f) => ({ ...f, venue: e.target.value }))} />
                                            </Field>
                                            <Field label="Date" htmlFor="ev-date">
                                                <TextInput id="ev-date" type="date" required value={eventForm.date} onChange={(e) => setEventForm((f) => ({ ...f, date: e.target.value }))} />
                                            </Field>
                                            <Field label="Entry Fee (EGP)" htmlFor="ev-fee">
                                                <TextInput id="ev-fee" type="number" min="0" value={eventForm.entryFee} onChange={(e) => setEventForm((f) => ({ ...f, entryFee: e.target.value }))} />
                                            </Field>
                                            <Field label="Prize Pool" htmlFor="ev-prize">
                                                <TextInput id="ev-prize" value={eventForm.prizePool} onChange={(e) => setEventForm((f) => ({ ...f, prizePool: e.target.value }))} />
                                            </Field>
                                        </div>
                                        <Field label="Description" htmlFor="ev-desc">
                                            <TextInput id="ev-desc" required value={eventForm.description} onChange={(e) => setEventForm((f) => ({ ...f, description: e.target.value }))} />
                                        </Field>
                                        <button type="submit" className="btn btn--maroon" disabled={busy === 'add-event'}>
                                            <Plus size={16} /> {busy === 'add-event' ? 'Publishing…' : 'Publish Event'}
                                        </button>
                                    </form>

                                    {eventsList.length > 0 && (
                                        <ul className="acct-list" style={{ marginTop: '1rem' }}>
                                            {eventsList.slice(0, 4).map((ev) => (
                                                <li key={ev.id} className="acct-row">
                                                    <div className="acct-row__body">
                                                        <strong>{ev.title}</strong>
                                                        <small>{ev.campus} · {ev.date} · {ev.registeredCount}/{ev.capacity} registered</small>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        className="btn btn--danger"
                                                        disabled={busy === `del-ev-${ev.id}`}
                                                        onClick={() => handleDeleteEvent(ev.id)}
                                                    >
                                                        <Trash2 size={14} />
                                                    </button>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </section>

                                <section className="card">
                                    <h2 className="acct-card__title">Tournament Schedule Lock</h2>
                                    <form onSubmit={handleBlockTournament} style={{ display: 'grid', gap: '0.7rem' }}>
                                        <div className="coach-grid">
                                            <Field label="Facility" htmlFor="tb-fac">
                                                <SelectInput
                                                    id="tb-fac"
                                                    value={blockForm.facilityId || facilities[0]?.id || ''}
                                                    onChange={(e) => setBlockForm((f) => ({ ...f, facilityId: e.target.value }))}
                                                >
                                                    {facilities.map((f) => (
                                                        <option key={f.id} value={f.id}>{f.name} ({f.campus})</option>
                                                    ))}
                                                </SelectInput>
                                            </Field>
                                            <Field label="Reason" htmlFor="tb-reason">
                                                <TextInput id="tb-reason" required value={blockForm.blockReason} onChange={(e) => setBlockForm((f) => ({ ...f, blockReason: e.target.value }))} />
                                            </Field>
                                            <Field label="Start Date" htmlFor="tb-s">
                                                <TextInput id="tb-s" type="date" required value={blockForm.startDate} onChange={(e) => setBlockForm((f) => ({ ...f, startDate: e.target.value }))} />
                                            </Field>
                                            <Field label="End Date" htmlFor="tb-e">
                                                <TextInput id="tb-e" type="date" required value={blockForm.endDate} onChange={(e) => setBlockForm((f) => ({ ...f, endDate: e.target.value }))} />
                                            </Field>
                                        </div>
                                        <button type="submit" className="btn btn--sand" disabled={busy === 'block-tourney'}>
                                            {busy === 'block-tourney' ? 'Locking…' : 'Block Slots for Tournament'}
                                        </button>
                                    </form>
                                </section>
                            </div>
                        </div>

                        {/* User Directory & Credit / Penalty Controls */}
                        <section className="card">
                            <h2 className="acct-card__title"><Users size={19} style={{ verticalAlign: '-3px' }} /> Member Directory &amp; Credit Controls</h2>
                            <ul className="acct-list">
                                {usersList.slice(0, 12).map((u) => (
                                    <li key={u.id} className="acct-row" style={{ flexWrap: 'wrap' }}>
                                        <div className="acct-row__body">
                                            <strong>{u.fullName} <span className="acct-chip">{u.role}</span></strong>
                                            <small>
                                                {u.email} · {u.campus} · Credit: {Number(u.universityCredit || 0).toFixed(2)} EGP
                                                {Number(u.penaltyFee) > 0 ? ` · Penalty: ${u.penaltyFee} EGP` : ''}
                                            </small>
                                        </div>
                                        <div className="acct-row__end">
                                            <button
                                                type="button"
                                                className="btn btn--maroon"
                                                disabled={busy === `user-${u.id}`}
                                                onClick={() => handleTopUpUser(u, 250)}
                                            >
                                                {busy === `user-${u.id}` ? 'Updating…' : '+250 EGP & Clear Penalty'}
                                            </button>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    </>
                )}
            </main>

            <Footer />
        </div>
    );
}
