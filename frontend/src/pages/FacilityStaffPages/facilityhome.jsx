import { useState } from 'react';
import {
    Wrench, CheckCircle2, AlertTriangle, QrCode, Building2, Plus, ShieldAlert,
} from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import { Field, TextInput, SelectInput } from '../../components/AuthLayout';
import { useAsync } from '../../hooks/useAsync';
import { getCurrentUser } from '../../api/users';
import {
    getOperationsAnalytics,
    resolveStaffTask,
    createStaffTask,
    triggerEmergencySOS,
    checkInBooking,
    updateVenueState,
} from '../../api/operations';
import '../../styles/account.css';
import '../../styles/coach.css';
import '../../styles/login.css';

const VENUE_STATES = ['OPEN', 'MAINTENANCE', 'TOURNAMENT', 'EXAM_HALL'];
const TASK_TYPES = [
    { value: 'PREP', label: 'Court Prep' },
    { value: 'CLEAN_UP', label: 'Clean-Up' },
    { value: 'MAINTENANCE_INSPECTION', label: 'Maintenance Inspection' },
    { value: 'EMERGENCY_SOS', label: 'Emergency SOS' },
];

export default function FacilityHome() {
    const { data: user, loading: userLoading, error: userError, reload: reloadUser } = useAsync(getCurrentUser, null);
    const { data: ops, loading, error, reload } = useAsync(getOperationsAnalytics, null);

    const [taskForm, setTaskForm] = useState({ facilityId: '', taskType: 'PREP', description: '' });
    const [checkInId, setCheckInId] = useState('');
    const [busyId, setBusyId] = useState(null);
    const [notice, setNotice] = useState(null);
    const [actionError, setActionError] = useState(null);

    const facilities = ops?.facilityHealthTracker ?? [];
    const tasks = ops?.recentStaffTasks ?? [];
    const recentBookings = ops?.recentBookings ?? [];
    const summary = ops?.operationsSummary ?? {};

    const handleResolve = async (taskId) => {
        setNotice(null);
        setActionError(null);
        setBusyId(`task-${taskId}`);
        try {
            const res = await resolveStaffTask(taskId);
            setNotice(res?.message || 'Task marked as resolved.');
            reload();
        } catch (err) {
            setActionError(err.message);
        } finally {
            setBusyId(null);
        }
    };

    const handleAddTask = async (e) => {
        e.preventDefault();
        setNotice(null);
        setActionError(null);
        const fid = taskForm.facilityId || facilities[0]?.id;
        if (!fid || !taskForm.description.trim()) {
            return setActionError('Please choose a facility and enter a task description.');
        }
        setBusyId('new-task');
        try {
            if (taskForm.taskType === 'EMERGENCY_SOS') {
                await triggerEmergencySOS(fid, null, taskForm.description.trim());
                setNotice('Emergency SOS alert dispatched to ground staff and security!');
            } else {
                await createStaffTask({
                    facilityId: Number(fid),
                    taskType: taskForm.taskType,
                    description: taskForm.description.trim(),
                });
                setNotice('Operations task logged to database.');
            }
            setTaskForm((f) => ({ ...f, description: '' }));
            reload();
        } catch (err) {
            setActionError(err.message);
        } finally {
            setBusyId(null);
        }
    };

    const handleVenueStateChange = async (facilityId, nextState) => {
        setNotice(null);
        setActionError(null);
        setBusyId(`fac-${facilityId}`);
        try {
            const res = await updateVenueState(facilityId, nextState, `Status updated to ${nextState} by Facility Operations.`);
            setNotice(res?.message || `Updated venue state to ${nextState}.`);
            reload();
        } catch (err) {
            setActionError(err.message);
        } finally {
            setBusyId(null);
        }
    };

    const handleCheckIn = async (bookingIdToUse) => {
        const bid = bookingIdToUse || checkInId;
        if (!bid) return setActionError('Enter a Booking ID to verify and check in.');
        setNotice(null);
        setActionError(null);
        setBusyId(`checkin-${bid}`);
        try {
            const res = await checkInBooking(bid);
            setNotice(res?.message || `Booking #${bid} checked in at gate!`);
            setCheckInId('');
            reload();
        } catch (err) {
            setActionError(err.message);
        } finally {
            setBusyId(null);
        }
    };

    const failed = userError || error;
    const retry = () => { reloadUser(); reload(); };

    return (
        <div className="acct">
            <Header user={user} homePath="/facility/home" />

            <main className="container acct__main">
                <div>
                    <h1 className="acct__title">Facility Operations Hub</h1>
                    <p className="acct__sub">
                        Ground staff task dispatch, 50-hour court health monitoring, dynamic venue locks, and turnstile QR check-in.
                    </p>
                </div>

                {userLoading || loading || failed ? (
                    <PageStatus loading={userLoading || loading} error={failed} onRetry={retry} />
                ) : (
                    <>
                        <section className="acct-stats" aria-label="Operations summary">
                            <div className="acct-stat"><b>{facilities.length}</b><span>Monitored Venues</span></div>
                            <div className="acct-stat"><b>{summary.pendingStaffTasks ?? 0}</b><span>Pending Tasks</span></div>
                            <div className="acct-stat"><b>{summary.emergencySosAlerts ?? 0}</b><span>Active SOS Alerts</span></div>
                            <div className="acct-stat"><b>{summary.activeWaitlistSubscriptions ?? 0}</b><span>Waitlist Alerts</span></div>
                        </section>

                        {notice && (
                            <p className="auth__notice" role="status" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                                <CheckCircle2 size={18} /> {notice}
                            </p>
                        )}
                        {actionError && <p className="auth__error" role="alert">{actionError}</p>}

                        <div className="acct-grid">
                            {/* Facility Health & Dynamic Venue States */}
                            <section className="card">
                                <h2 className="acct-card__title"><Building2 size={19} style={{ verticalAlign: '-3px' }} /> Venue Health &amp; Dynamic States</h2>
                                <ul className="acct-list">
                                    {facilities.map((f) => {
                                        const ratio = Math.min(100, Math.round(((f.hoursPlayed || 0) / (f.maintenanceLimit || 50)) * 100));
                                        return (
                                            <li key={f.id} className="acct-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: '0.55rem' }}>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                                                    <div>
                                                        <strong>{f.name}</strong>
                                                        <small style={{ display: 'block', color: 'var(--muted)' }}>
                                                            {f.campus} · {f.hoursPlayed ?? 0}/{f.maintenanceLimit ?? 50} play hrs ({ratio}%)
                                                        </small>
                                                    </div>
                                                    <span className="acct-chip">{f.venueState}</span>
                                                </div>

                                                <div className="reward-bar" style={{ marginTop: 0, height: '0.45rem' }}>
                                                    <i style={{ width: `${ratio}%` }} />
                                                </div>

                                                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                                                    {VENUE_STATES.map((st) => (
                                                        <button
                                                            key={st}
                                                            type="button"
                                                            className={`btn ${f.venueState === st ? 'btn--maroon' : 'btn--sand'}`}
                                                            style={{ padding: '0.35rem 0.65rem', fontSize: '0.75rem' }}
                                                            disabled={busyId === `fac-${f.id}` || f.venueState === st}
                                                            onClick={() => handleVenueStateChange(f.id, st)}
                                                        >
                                                            {st.replace('_', ' ')}
                                                        </button>
                                                    ))}
                                                </div>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </section>

                            {/* Gate Turnstile QR Check-In + New Task Dispatch */}
                            <div style={{ display: 'grid', gap: '1.25rem' }}>
                                <section className="card">
                                    <h2 className="acct-card__title"><QrCode size={19} style={{ verticalAlign: '-3px' }} /> Gate Turnstile Check-In</h2>
                                    <div style={{ display: 'flex', gap: '0.6rem', marginBottom: '0.9rem' }}>
                                        <input
                                            type="number"
                                            className="auth-input"
                                            placeholder="Enter Booking ID (e.g. 1)"
                                            value={checkInId}
                                            onChange={(e) => setCheckInId(e.target.value)}
                                        />
                                        <button
                                            type="button"
                                            className="btn btn--maroon"
                                            disabled={busyId?.startsWith('checkin-')}
                                            onClick={() => handleCheckIn(checkInId)}
                                        >
                                            Verify &amp; Unlock Gate
                                        </button>
                                    </div>

                                    {recentBookings.length > 0 && (
                                        <ul className="acct-list">
                                            {recentBookings.slice(0, 4).map((b) => (
                                                <li key={b.id} className="acct-row">
                                                    <div className="acct-row__body">
                                                        <strong>#{b.id} · {b.facility?.name}</strong>
                                                        <small>{b.user?.fullName} · {b.schedule?.startTime}–{b.schedule?.endTime} · {b.status}</small>
                                                    </div>
                                                    {b.status === 'CONFIRMED' ? (
                                                        <button
                                                            type="button"
                                                            className="btn btn--maroon"
                                                            disabled={busyId === `checkin-${b.id}`}
                                                            onClick={() => handleCheckIn(b.id)}
                                                        >
                                                            Check In
                                                        </button>
                                                    ) : (
                                                        <span className="acct-chip">{b.status}</span>
                                                    )}
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </section>

                                <section className="card">
                                    <h2 className="acct-card__title"><Plus size={19} style={{ verticalAlign: '-3px' }} /> Log Task / Dispatch SOS</h2>
                                    <form onSubmit={handleAddTask} style={{ display: 'grid', gap: '0.75rem' }}>
                                        <div className="coach-grid">
                                            <Field label="Facility" htmlFor="ft-fac">
                                                <SelectInput
                                                    id="ft-fac"
                                                    value={taskForm.facilityId || facilities[0]?.id || ''}
                                                    onChange={(e) => setTaskForm((f) => ({ ...f, facilityId: e.target.value }))}
                                                >
                                                    {facilities.map((f) => (
                                                        <option key={f.id} value={f.id}>{f.name} ({f.campus})</option>
                                                    ))}
                                                </SelectInput>
                                            </Field>

                                            <Field label="Task Type" htmlFor="ft-type">
                                                <SelectInput
                                                    id="ft-type"
                                                    value={taskForm.taskType}
                                                    onChange={(e) => setTaskForm((f) => ({ ...f, taskType: e.target.value }))}
                                                >
                                                    {TASK_TYPES.map((t) => (
                                                        <option key={t.value} value={t.value}>{t.label}</option>
                                                    ))}
                                                </SelectInput>
                                            </Field>
                                        </div>

                                        <Field label="Description" htmlFor="ft-desc">
                                            <TextInput
                                                id="ft-desc"
                                                required
                                                placeholder="Describe preparation, cleanup, or emergency details…"
                                                value={taskForm.description}
                                                onChange={(e) => setTaskForm((f) => ({ ...f, description: e.target.value }))}
                                            />
                                        </Field>

                                        <button type="submit" className="btn btn--maroon" disabled={busyId === 'new-task'}>
                                            {busyId === 'new-task' ? 'Dispatching…' : 'Dispatch Task'}
                                        </button>
                                    </form>
                                </section>
                            </div>
                        </div>

                        {/* Staff Tasks Queue */}
                        <section className="card">
                            <h2 className="acct-card__title"><Wrench size={19} style={{ verticalAlign: '-3px' }} /> Ground Staff Operations Queue</h2>
                            {tasks.length === 0 ? (
                                <div className="acct-empty">No ground staff tasks logged.</div>
                            ) : (
                                <ul className="acct-list">
                                    {tasks.map((t) => {
                                        const isSos = t.taskType === 'EMERGENCY_SOS';
                                        return (
                                            <li key={t.id} className="acct-row">
                                                <span className="acct-row__icon">
                                                    {isSos ? <ShieldAlert size={18} /> : <AlertTriangle size={18} />}
                                                </span>
                                                <div className="acct-row__body">
                                                    <strong>{t.taskType.replace(/_/g, ' ')} · {t.facility?.name || `Facility #${t.facilityId}`}</strong>
                                                    <small>{t.description}</small>
                                                </div>
                                                <div className="acct-row__end">
                                                    {t.isResolved ? (
                                                        <span className="acct-chip">Resolved</span>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            className="btn btn--maroon"
                                                            disabled={busyId === `task-${t.id}`}
                                                            onClick={() => handleResolve(t.id)}
                                                        >
                                                            {busyId === `task-${t.id}` ? 'Resolving…' : 'Mark Resolved'}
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
