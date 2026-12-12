import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarRange, Download, FileText } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import { CampusPicker } from '../../components/CampusCategoryPicker';
import { Field, SelectInput } from '../../components/AuthLayout';
import { useAsync } from '../../hooks/useAsync';
import { getCurrentUser } from '../../api/users';
import { campusName } from '../../utils/campusCategories';
import {
    MONTHS, PERIODS, SECTIONS, yearOptions, monthOptions, periodRange,
    normalizeReport, generateReport,
} from '../../utils/reportData';
import { fetchReport } from '../../api/reports';
import { BarChart, LineChart, DonutChart, SplitBar, STATUS_COLORS } from '../../components/reportCharts';
import '../../styles/account.css';
import '../../styles/admin.css';

const money = (v) => `EGP ${Number(v || 0).toFixed(2)}`;

function Stat({ value, label }) {
    return <div className="acct-stat"><b>{value}</b><span>{label}</span></div>;
}

function Card({ title, note, children }) {
    return (
        <section className="card rep-card">
            <h2 className="acct-card__title">{title}</h2>
            {note && <p className="rep-card__note">{note}</p>}
            {children}
        </section>
    );
}

export default function AdminReports() {
    const { data: user, loading: userLoading, error: userError, reload: reloadUser } = useAsync(getCurrentUser, null);

    const now = useMemo(() => new Date(), []);
    const [campus, setCampus] = useState('GIU');
    const [period, setPeriod] = useState('1');
    const [month, setMonth] = useState(now.getMonth());
    const [year, setYear] = useState(now.getFullYear());
    const [tab, setTab] = useState('bookings');

    const [state, setState] = useState({ loading: true, error: null, raw: null });
    const [exportOpen, setExportOpen] = useState(false);
    const [scope, setScope] = useState('selected'); // 'selected' | 'complete'
    const [format, setFormat] = useState('pdf');
    const [exportError, setExportError] = useState(null);

    const range = useMemo(() => periodRange({ period, month, year, now }), [period, month, year, now]);
    const months = monthOptions(year, now);

    // the month list shrinks with the year: never keep a month that is not available
    const chooseYear = (v) => {
        const y = Number(v);
        setYear(y);
        const last = monthOptions(y, now).at(-1);
        if (month > last) setMonth(last);
    };

    const load = useCallback(async () => {
        setState((s) => ({ ...s, loading: true, error: null }));
        try {
            const raw = await fetchReport({ campus, from: range.from, to: range.to });
            setState({ loading: false, error: null, raw });
        } catch (err) {
            setState({ loading: false, error: err.message, raw: null });
        }
    }, [campus, range]);

    useEffect(() => { load(); }, [load]);

    const data = useMemo(() => normalizeReport(state.raw, range.months), [state.raw, range]);

    const sectionLabel = SECTIONS.find((s) => s.key === tab).label;
    const keys = scope === 'complete' ? SECTIONS.map((s) => s.key) : [tab];
    const contentLabel = scope === 'complete'
        ? `Complete report (${SECTIONS.map((s) => s.label).join(', ')})`
        : `${sectionLabel} section`;

    const runExport = () => {
        setExportError(null);
        try {
            generateReport({
                format,
                keys,
                data,
                meta: { campusName: campusName(campus), periodTitle: range.title, periodText: range.text, contentLabel },
            });
        } catch (err) {
            setExportError(err.message);
        }
    };

    const exportButton = (
        <div className="rep-export-row">
            <button type="button" className="btn btn--maroon" onClick={() => setExportOpen((o) => !o)}>
                <Download size={16} /> Export report
            </button>
        </div>
    );

    const b = data.bookings;
    const peak = [...b.peakHours].sort((x, y) => y.count - x.count).slice(0, 5);
    const peakMax = Math.max(1, ...peak.map((h) => h.count));
    const statusSegments = [
        { label: 'Completed', value: b.status.completed, color: STATUS_COLORS.completed },
        { label: 'Active', value: b.status.active, color: STATUS_COLORS.active },
        { label: 'Cancelled', value: b.status.cancelled, color: STATUS_COLORS.cancelled },
    ];
    const rev = data.revenue;
    const u = data.users;
    const act = data.activities;

    return (
        <div className="acct adm">
            <Header user={user} homePath="/admin/home" />

            <main className="container acct__main">
                <div className="adm-head">
                    <div>
                        <h1 className="acct__title">Reports</h1>
                        <p className="acct__sub">Choose a campus and a period to see bookings, revenue, users and activities.</p>
                    </div>
                </div>

                {userLoading || userError ? (
                    <PageStatus loading={userLoading} error={userError} onRetry={reloadUser} />
                ) : (
                    <>
                        <div className="rep-top">
                            <div className="rep-top__filters">
                                <CampusPicker campus={campus} onCampus={setCampus} />

                                <div className="rep-controls">
                                    <Field label="Period" htmlFor="rep-period">
                                        <SelectInput id="rep-period" value={period} onChange={(e) => setPeriod(e.target.value)}>
                                            {PERIODS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                                        </SelectInput>
                                    </Field>

                                    {period === '1' && (
                                        <>
                                            <Field label="Month" htmlFor="rep-month">
                                                <SelectInput id="rep-month" value={month} onChange={(e) => setMonth(Number(e.target.value))}>
                                                    {months.map((m) => <option key={m} value={m}>{MONTHS[m]}</option>)}
                                                </SelectInput>
                                            </Field>
                                            <Field label="Year" htmlFor="rep-year">
                                                <SelectInput id="rep-year" value={year} onChange={(e) => chooseYear(e.target.value)}>
                                                    {yearOptions(now).map((y) => <option key={y} value={y}>{y}</option>)}
                                                </SelectInput>
                                            </Field>
                                        </>
                                    )}
                                </div>
                            </div>
                            <section className="rep-period" aria-label="Selected reporting period">
                                <CalendarRange size={22} strokeWidth={1.8} />
                                <div>
                                    <small>Selected reporting period</small>
                                    <strong>{range.title}</strong>
                                    <span>{range.text} · {campusName(campus)}</span>
                                </div>
                            </section>
                        </div>

                        <div className="adm-tabs" role="tablist" aria-label="Report section">
                            {SECTIONS.map((s) => (
                                <button
                                    key={s.key}
                                    type="button"
                                    role="tab"
                                    aria-selected={tab === s.key}
                                    className={`adm-tab${tab === s.key ? ' adm-tab--on' : ''}`}
                                    onClick={() => setTab(s.key)}
                                >
                                    {s.label}
                                </button>
                            ))}
                        </div>

                        {state.loading ? (
                            <PageStatus loading error={null} onRetry={load} />
                        ) : state.error ? (
                            <PageStatus loading={false} error={state.error} onRetry={load} />
                        ) : (
                            <>
                                {tab === 'bookings' && (
                                    <div className="rep-grid">
                                        <Card title="Booking activity" note={`Total number of bookings: ${b.total}`}>
                                            <BarChart data={b.byMonth} label="Bookings per month" />
                                        </Card>

                                        <Card title="Booking status">
                                            <div className="rep-donut-row">
                                                <DonutChart segments={statusSegments} centerValue={b.total} centerLabel="total bookings" label="Booking status" />
                                                <ul className="rep-legend">
                                                    {statusSegments.map((s) => (
                                                        <li key={s.label}><i style={{ background: s.color }} />{s.label}<b>{s.value}</b></li>
                                                    ))}
                                                </ul>
                                            </div>
                                        </Card>

                                        <Card title="Most booked facilities" note="Number of reservations">
                                            {b.topFacilities.length === 0 ? <p className="rep-empty">No bookings in this period.</p> : (
                                                <ol className="rep-rank">
                                                    {b.topFacilities.map((f, i) => (
                                                        <li key={f.name}><span>{i + 1}</span><strong>{f.name}</strong><b>{f.reservations}</b></li>
                                                    ))}
                                                </ol>
                                            )}
                                        </Card>

                                        <Card title="Peak booking hours" note="The hours with the most bookings">
                                            {peak.length === 0 ? <p className="rep-empty">No bookings in this period.</p> : (
                                                <ul className="rep-hours">
                                                    {peak.map((h) => (
                                                        <li key={h.hour}>
                                                            <span>{String(h.hour).padStart(2, '0')}:00</span>
                                                            <div><i style={{ width: `${(h.count / peakMax) * 100}%` }} /></div>
                                                            <b>{h.count}</b>
                                                        </li>
                                                    ))}
                                                </ul>
                                            )}
                                        </Card>
                                    </div>
                                )}

                                {tab === 'revenue' && (
                                    <div className="rep-grid">
                                        <Card title="Revenue trend" note="Gross booking revenue over time">
                                            <LineChart data={rev.byMonth} label="Gross revenue per month" fmt={(v) => `${v}`} />
                                        </Card>

                                        <Card title="Financial breakdown">
                                            <section className="wallet-balance rep-balance">
                                                <div>
                                                    <p className="wallet-balance__label">Gross Booking Revenue</p>
                                                    <p className="wallet-balance__value">{money(rev.gross)}</p>
                                                </div>
                                                <div className="wallet-balance__side">
                                                    <span>20% Maintenance Cut: <b>{money(rev.maintenance)}</b></span>
                                                    <span>Net University Revenue: <b>{money(rev.net)}</b></span>
                                                </div>
                                            </section>
                                            <SplitBar net={rev.net} maintenance={rev.maintenance} />
                                        </Card>
                                    </div>
                                )}

                                {tab === 'users' && (
                                    <div className="rep-grid">
                                        <Card title="User distribution" note="Current registered users by role">
                                            <div className="rep-stats">
                                                <Stat value={u.byRole.students} label="Students" />
                                                <Stat value={u.byRole.staff} label="Staff" />
                                                <Stat value={u.byRole.external} label="External users" />
                                                <Stat value={u.byRole.coaches} label="Coaches" />
                                            </div>
                                        </Card>

                                        <Card title="This period">
                                            <div className="rep-stats">
                                                <Stat value={u.registrations} label="New registrations" />
                                                <Stat value={u.active} label="Active users" />
                                                <Stat value={u.banned} label="Banned users" />
                                                <Stat value={u.cancelledBookings} label="Cancelled bookings" />
                                            </div>
                                        </Card>

                                        <Card title="Registration trend" note="New registrations over time">
                                            <BarChart data={u.registrationsByMonth} label="New registrations per month" />
                                        </Card>
                                    </div>
                                )}

                                {tab === 'activities' && (
                                    <div className="rep-grid">
                                        <Card title="Programs">
                                            <div className="rep-stats">
                                                <Stat value={act.programs.totalRegistrations} label="Total registrations" />
                                                <Stat value={act.programs.activeParticipants} label="Active participants" />
                                                <Stat value={act.programs.completed} label="Completed programs" />
                                            </div>
                                        </Card>

                                        <Card title="Events">
                                            <div className="rep-stats">
                                                <Stat value={act.events.totalRegistrations} label="Total registrations" />
                                                <Stat value={`${act.events.fillRate}%`} label="Registration fill rate" />
                                            </div>
                                        </Card>

                                        <Card title="Tournaments">
                                            <div className="rep-stats">
                                                <Stat value={act.tournaments.totalRegistrations} label="Total registrations" />
                                                <Stat value={act.tournaments.active} label="Active tournaments" />
                                                <Stat value={`${act.tournaments.fillRate}%`} label="Registration fill rate" />
                                            </div>
                                        </Card>

                                        <Card title="Offers & rewards">
                                            <div className="rep-stats">
                                                <Stat value={act.offers.claimed} label="Offers claimed" />
                                                <Stat value={act.offers.redeemed} label="Offers redeemed" />
                                                <Stat value={act.offers.pointsSpent} label="Points spent" />
                                            </div>
                                        </Card>
                                    </div>
                                )}

                                {exportButton}

                                {exportOpen && (
                                    <section className="card rep-export">
                                        <h2 className="acct-card__title"><FileText size={19} style={{ verticalAlign: '-3px' }} /> Export report</h2>

                                        <div className="rep-export__grid">
                                            <div className="rep-export__col">
                                                <p className="rep-export__label">What to export</p>
                                                <label className="rep-radio">
                                                    <input type="radio" name="scope" checked={scope === 'selected'} onChange={() => setScope('selected')} />
                                                    Selected section <small>({sectionLabel})</small>
                                                </label>
                                                <label className="rep-radio">
                                                    <input type="radio" name="scope" checked={scope === 'complete'} onChange={() => setScope('complete')} />
                                                    Complete report <small>(all 4 sections)</small>
                                                </label>

                                                <p className="rep-export__label">File format</p>
                                                <label className="rep-radio">
                                                    <input type="radio" name="format" checked={format === 'pdf'} onChange={() => setFormat('pdf')} />
                                                    PDF
                                                </label>
                                                <label className="rep-radio">
                                                    <input type="radio" name="format" checked={format === 'csv'} onChange={() => setFormat('csv')} />
                                                    CSV
                                                </label>
                                            </div>

                                            <div className="rep-export__details">
                                                <p className="rep-export__label">Report details</p>
                                                <dl>
                                                    <div><dt>Campus</dt><dd>{campusName(campus)}</dd></div>
                                                    <div><dt>Period</dt><dd>{range.title}<br /><small>{range.text}</small></dd></div>
                                                    <div><dt>Content</dt><dd>{contentLabel}</dd></div>
                                                    <div><dt>Format</dt><dd>{format.toUpperCase()}</dd></div>
                                                </dl>
                                            </div>
                                        </div>

                                        {exportError && <p className="auth__error" role="alert">{exportError}</p>}

                                        <button type="button" className="btn btn--maroon" onClick={runExport}>
                                            <Download size={16} /> Generate {format.toUpperCase()} report
                                        </button>
                                    </section>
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