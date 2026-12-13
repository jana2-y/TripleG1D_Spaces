// Small SVG charts for the reports page (no chart library needed).
// Colors: black, yellow and red only (the project's flag colors).

const INK = '#111111';
const YELLOW = '#f2c230';
const RED = '#c8102e';
const GRID = 'var(--border, #e5ddd7)';

const niceMax = (max) => {
    if (max <= 4) return 4; // small counts: 0,1,2,3,4 (no repeated numbers on the axis)
    const pow = 10 ** Math.floor(Math.log10(max));
    const unit = max / pow <= 2 ? pow / 2 : max / pow <= 5 ? pow : pow * 2;
    return Math.ceil(max / unit) * unit;
};

const PAD = { top: 16, right: 16, bottom: 26, left: 44 };
// flat charts are wide and short; "tall" charts have a taller drawing area
const dims = (tall) => (tall ? { W: 560, H: 250 } : { W: 880, H: 170 });

function Axes({ max, labels, fmt = (v) => v, W, H }) {
    const plotH = H - PAD.top - PAD.bottom;
    const plotW = W - PAD.left - PAD.right;
    const ticks = [0, 0.25, 0.5, 0.75, 1];
    const step = Math.ceil(labels.length / 10);
    return (
        <>
            {ticks.map((t) => {
                const y = PAD.top + plotH - plotH * t;
                return (
                    <g key={t}>
                        <line x1={PAD.left} x2={W - PAD.right} y1={y} y2={y} style={{ stroke: GRID }} strokeWidth="1" />
                        <text x={PAD.left - 8} y={y + 4} textAnchor="end" fontSize="11" style={{ fill: INK }}>{fmt(Math.round(max * t))}</text>
                    </g>
                );
            })}
            {labels.map((l, i) => (i % step === 0 ? (
                <text key={l + i} x={PAD.left + (plotW / labels.length) * (i + 0.5)} y={H - 8} textAnchor="middle" fontSize="11" style={{ fill: INK }}>{l}</text>
            ) : null))}
        </>
    );
}

// colors: optional list, bar i gets colors[i % colors.length]
export function BarChart({ data, label = 'Bar chart', colors = [RED], tall = false }) {
    const { W, H } = dims(tall);
    const plotH = H - PAD.top - PAD.bottom;
    const plotW = W - PAD.left - PAD.right;
    const max = niceMax(Math.max(0, ...data.map((d) => d.value)));
    const slot = plotW / Math.max(1, data.length);
    const barW = Math.min(46, slot * 0.6);
    // with many bars (one per day) the numbers on top would overlap, so they only show on short charts
    const showValues = data.length <= 12;
    return (
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className={`rep-svg${tall ? ' rep-svg--tall' : ''}`}>
            <Axes max={max} labels={data.map((d) => d.label)} W={W} H={H} />
            {data.map((d, i) => {
                const h = (d.value / max) * plotH;
                const x = PAD.left + slot * i + (slot - barW) / 2;
                return (
                    <g key={d.key ?? d.label}>
                        <rect x={x} y={PAD.top + plotH - h} width={barW} height={h} rx="4" style={{ fill: colors[i % colors.length] }}>
                            <title>{`${d.tip ?? d.label}: ${d.value}`}</title>
                        </rect>
                        {showValues && d.value > 0 && (
                            <text x={x + barW / 2} y={PAD.top + plotH - h - 5} textAnchor="middle" fontSize="11" fontWeight="700" style={{ fill: INK }}>{d.value}</text>
                        )}
                    </g>
                );
            })}
        </svg>
    );
}

export function LineChart({ data, label = 'Line chart', fmt = (v) => v, tall = false }) {
    const { W, H } = dims(tall);
    const plotH = H - PAD.top - PAD.bottom;
    const plotW = W - PAD.left - PAD.right;
    const max = niceMax(Math.max(0, ...data.map((d) => d.value)));
    const slot = plotW / Math.max(1, data.length);
    const pts = data.map((d, i) => ({
        ...d,
        x: PAD.left + slot * (i + 0.5),
        y: PAD.top + plotH - (d.value / max) * plotH,
    }));
    const base = PAD.top + plotH;
    const dots = data.length <= 31;
    return (
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="rep-svg">
            <defs>
                <linearGradient id="rep-area" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#c8102e" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="#c8102e" stopOpacity="0.03" />
                </linearGradient>
            </defs>
            <Axes max={max} labels={data.map((d) => d.label)} fmt={fmt} W={W} H={H} />
            {pts.length > 1 && (
                <polygon
                    points={`${pts[0].x},${base} ${pts.map((p) => `${p.x},${p.y}`).join(' ')} ${pts[pts.length - 1].x},${base}`}
                    fill="url(#rep-area)"
                />
            )}
            {pts.length > 1 && (
                <polyline points={pts.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" style={{ stroke: RED }} strokeWidth="2.5" strokeLinejoin="round" />
            )}
            {pts.map((p) => (
                <circle key={p.key ?? p.label} cx={p.x} cy={p.y} r={dots ? 4 : 3} style={{ fill: YELLOW, stroke: RED }} strokeWidth="2">
                    <title>{`${p.tip ?? p.label}: ${fmt(p.value)}`}</title>
                </circle>
            ))}
        </svg>
    );
}

export function DonutChart({ segments, centerLabel, centerValue, label = 'Donut chart' }) {
    const total = segments.reduce((s, x) => s + x.value, 0);
    const R = 62;
    const C = 2 * Math.PI * R;
    let offset = 0;
    return (
        <svg viewBox="0 0 180 180" role="img" aria-label={label} className="rep-donut">
            <circle cx="90" cy="90" r={R} fill="none" style={{ stroke: GRID }} strokeWidth="22" />
            {total > 0 && segments.map((s) => {
                const len = (s.value / total) * C;
                const el = (
                    <circle key={s.label} cx="90" cy="90" r={R} fill="none" style={{ stroke: s.color }} strokeWidth="22"
                        strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-offset} transform="rotate(-90 90 90)">
                        <title>{`${s.label}: ${s.value}`}</title>
                    </circle>
                );
                offset += len;
                return el;
            })}
            <text x="90" y="88" textAnchor="middle" fontSize="26" fontWeight="800" style={{ fill: INK }}>{centerValue}</text>
            <text x="90" y="107" textAnchor="middle" fontSize="11" style={{ fill: INK }}>{centerLabel}</text>
        </svg>
    );
}

// the 80% / 20% split bar of the financial breakdown (empty and grey when there is no revenue)
export function SplitBar({ net, maintenance }) {
    const total = net + maintenance;
    if (total <= 0) {
        return (
            <div className="rep-split">
                <div className="rep-split__bar" role="img" aria-label="No revenue in this period">
                    <span style={{ width: '100%', background: GRID }} />
                </div>
                <p className="rep-split__legend"><span>No revenue in this period</span></p>
            </div>
        );
    }
    const netPct = (net / total) * 100;
    return (
        <div className="rep-split">
            <div className="rep-split__bar" role="img" aria-label="80 percent university, 20 percent maintenance">
                <span style={{ width: `${netPct}%`, background: INK }} />
                <span style={{ width: `${100 - netPct}%`, background: YELLOW }} />
            </div>
            <p className="rep-split__legend"><span>80% University</span><span>20% Maintenance</span></p>
        </div>
    );
}

export const STATUS_COLORS = { completed: INK, active: YELLOW, cancelled: RED };
export const PEAK_COLORS = [RED, YELLOW];