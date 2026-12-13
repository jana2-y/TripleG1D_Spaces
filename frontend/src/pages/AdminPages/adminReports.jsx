import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarRange, Check, Download, FileText, Info, Layers, Table, X } from 'lucide-react';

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
import { BarChart, LineChart, DonutChart, SplitBar, STATUS_COLORS, PEAK_COLORS } from '../../components/reportCharts';
import '../../styles/account.css';
import '../../styles/admin.css';
import '../../styles/reports.css';

const money = (v, currency = 'EGP') => `${currency} ${Number(v || 0).toFixed(2)}`;

function Stat({ value, label }) {
    return <div className="acct-stat"><b>{value}</b><span>{label}</span></div>;
}

function Card({ title, note, wide, children }) {
    return (
        <section className={`card rep-card${wide ? ' rep-card--wide' : ''}`}>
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

    // the export popup closes with Escape and locks the page behind it
    useEffect(() => {
        if (!exportOpen) return undefined;
        const onKey = (e) => e.key === 'Escape' && setExportOpen(false);
        document.addEventListener('keydown', onKey);
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.removeEventListener('keydown', onKey);
            document.body.style.overflow = prev;
        };
    }, [exportOpen]);

    const data = useMemo(() => normalizeReport(state.raw, range), [state.raw, range]);

    const sectionLabel = SECTIONS.find((s) => s.key === tab).label;
    const keys = scope === 'complete' ? SECTIONS.map((s) => s.key) : [tab];
    const contentLabel = scope === 'complete'
        ? `Complete report (${SECTIONS.map((s) => s.label).join(', ')})`
        : `Selected section "${sectionLabel}"`;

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
    // the 5 busiest hours, busiest first
    const peak = [...b.peakHours].sort((x, y) => y.count - x.count).slice(0, 5)
        .map((h) => ({ key: String(h.hour), label: `${String(h.hour).padStart(2, '0')}:00`, tip: `${String(h.hour).padStart(2, '0')}:00 – ${String(h.hour + 1).padStart(2, '0')}:00`, value: h.count }));
    const per = data.unit === 'week' ? 'week' : 'month';
    const reportCurrency = data.currency || (campus === 'BERLIN' ? 'EUR' : 'EGP');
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
                            <div className="rep-top__side">
                                <section className="rep-period" aria-label="Selected reporting period">
                                    <CalendarRange size={22} strokeWidth={1.8} />
                                    <div>
                                        <small>Selected reporting period</small>
                                        <strong>{range.title}</strong>
                                        <span>{range.text} · {campusName(campus)}</span>
                                    </div>
                                </section>
                                {exportButton}
                            </div>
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
                                    <div className="rep-grid rep-grid--bookings">
                                        <Card title="Booking activity" note={`Total number of bookings: ${b.total}`}>
                                            <BarChart tall data={b.byMonth} label={`Bookings per ${per}`} />
                                        </Card>

                                        <div className="rep-col">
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
                                        </div>

                                        <Card title="Peak booking hours" note="The 5 hours with the most bookings">
                                            {peak.length === 0 ? <p className="rep-empty">No bookings in this period.</p> : (
                                                <BarChart tall data={peak} label="Peak booking hours" colors={PEAK_COLORS} />
                                            )}
                                        </Card>
                                    </div>
                                )}

                                {tab === 'revenue' && (
                                    <div className="rep-grid">
                                        <Card title="Revenue trend" note={`Gross revenue per ${per}`}>
                                            <LineChart data={rev.byMonth} label={`Gross revenue per ${per}`} fmt={(v) => `${v}`} />
                                        </Card>

                                        <Card title="Financial breakdown">
                                            <dl className="rep-fin">
                                                <div><dt>Gross Revenue</dt><dd>{money(rev.gross, reportCurrency)}</dd></div>
                                                <div><dt>Maintenance (20%)</dt><dd>{money(rev.maintenance, reportCurrency)}</dd></div>
                                                <div><dt>Net University Revenue</dt><dd className="rep-fin__net">{money(rev.net, reportCurrency)}</dd></div>
                                            </dl>
                                            <SplitBar net={rev.net} maintenance={rev.maintenance} />
                                        </Card>
                                    </div>
                                )}

                                {tab === 'users' && (
                                    <div className="rep-grid rep-grid--users">
                                        <div className="rep-col rep-col--even">
                                            <Card title="User distribution" note="Current registered users by role">
                                                <div className="rep-stats">
                                                    <Stat value={u.byRole.students} label="Students" />
                                                    <Stat value={u.byRole.staff} label="Staff" />
                                                    <Stat value={u.byRole.external} label="External users" />
                                                    <Stat value={u.byRole.coaches} label="Coaches" />
                                                </div>
                                            </Card>

                                            <Card title="This period" note="Numbers for the selected period">
                                                <div className="rep-stats">
                                                    <Stat value={u.registrations} label="New registrations" />
                                                    <Stat value={u.active} label="Active users" />
                                                    <Stat value={u.banned} label="Banned users" />
                                                    <Stat value={u.cancelledBookings} label="Cancelled bookings" />
                                                </div>
                                            </Card>
                                        </div>

                                        <Card title="Registration trend" note={`New registrations per ${per}`}>
                                            <BarChart tall data={u.registrationsByMonth} label={`New registrations per ${per}`} />
                                        </Card>
                                    </div>
                                )}

                                {tab === 'activities' && (
                                    <div className="rep-grid">
                                        <Card title="Activity trend" note={`Programs, events, tournaments and offers per ${per}`} wide>
                                            <BarChart data={act.byMonth} label={`Activities per ${per}`} />
                                        </Card>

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

                            </>
                        )}
                    </>
                )}
            </main>

            {exportOpen && (
                <div className="rep-modal-backdrop" onClick={() => setExportOpen(false)}>
                    <div className="rep-modal" role="dialog" aria-modal="true" aria-labelledby="rep-modal-title" onClick={(e) => e.stopPropagation()}>
                        <header className="rep-modal__head">
                            <div>
                                <h2 id="rep-modal-title">Export Report</h2>
                                <p>Choose the report content and file format.</p>
                            </div>
                            <button type="button" className="rep-modal__x" aria-label="Close" onClick={() => setExportOpen(false)}>
                                <X size={18} />
                            </button>
                        </header>

                        <p className="rep-modal__label">Report Content</p>
                        <div className="rep-options">
                            <button type="button" className={`rep-option${scope === 'selected' ? ' rep-option--on' : ''}`} aria-pressed={scope === 'selected'} onClick={() => setScope('selected')}>
                                <FileText size={22} strokeWidth={1.6} />
                                <span><strong>Selected Section</strong><small>Export only {sectionLabel.toLowerCase()} analytics.</small></span>
                                <i className="rep-option__check">{scope === 'selected' && <Check size={14} strokeWidth={3} />}</i>
                            </button>
                            <button type="button" className={`rep-option${scope === 'complete' ? ' rep-option--on' : ''}`} aria-pressed={scope === 'complete'} onClick={() => setScope('complete')}>
                                <Layers size={22} strokeWidth={1.6} />
                                <span><strong>Complete Report</strong><small>Bookings, Revenue, Users and Activities.</small></span>
                                <i className="rep-option__check">{scope === 'complete' && <Check size={14} strokeWidth={3} />}</i>
                            </button>
                        </div>

                        <p className="rep-modal__label">File Format</p>
                        <div className="rep-formats">
                            <button type="button" className={`rep-format${format === 'pdf' ? ' rep-format--on' : ''}`} aria-pressed={format === 'pdf'} onClick={() => setFormat('pdf')}>
                                <FileText size={26} strokeWidth={1.6} />
                                <strong>PDF</strong><small>Formatted report</small>
                            </button>
                            <button type="button" className={`rep-format${format === 'csv' ? ' rep-format--on' : ''}`} aria-pressed={format === 'csv'} onClick={() => setFormat('csv')}>
                                <Table size={26} strokeWidth={1.6} />
                                <strong>CSV</strong><small>Spreadsheet data</small>
                            </button>
                        </div>

                        <section className="rep-details">
                            <h3><Info size={16} /> Report Details</h3>
                            <dl>
                                <div><dt>Campus</dt><dd>{campusName(campus)}</dd></div>
                                <div><dt>Period</dt><dd>{range.text}</dd></div>
                                <div><dt>Content</dt><dd>{scope === 'complete' ? 'Complete report' : `"${sectionLabel}"`}</dd></div>
                                <div><dt>Format</dt><dd>{format.toUpperCase()}</dd></div>
                            </dl>
                        </section>

                        {exportError && <p className="auth__error" role="alert">{exportError}</p>}

                        <button type="button" className="rep-generate" onClick={runExport}>
                            <Download size={17} /> Generate {format.toUpperCase()} Report
                        </button>
                    </div>
                </div>
            )}

            <Footer />
        </div>
    );
}