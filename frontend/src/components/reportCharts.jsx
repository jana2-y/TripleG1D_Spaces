// Small SVG charts for the reports page (no chart library needed).

const INK = '#111111';
const GOLD = 'var(--gold, #c99a2e)';
const MAROON = 'var(--maroon, #8a1c2b)';
const GREEN = '#1f6b3f';
const GRID = 'var(--border, #e5ddd7)';
const MUTED = 'var(--muted, #6b6b6b)';

const niceMax = (max) => {
    if (max <= 0) return 4;
    const pow = 10 ** Math.floor(Math.log10(max));
    const unit = max / pow <= 2 ? pow / 2 : max / pow <= 5 ? pow : pow * 2;
    return Math.ceil(max / unit) * unit;
};

const W = 560;
const H = 240;
const PAD = { top: 16, right: 16, bottom: 34, left: 48 };

function Axes({ max, labels, fmt = (v) => v }) {
    const plotH = H - PAD.top - PAD.bottom;
    const plotW = W - PAD.left - PAD.right;
    const ticks = [0, 0.25, 0.5, 0.75, 1];
    const step = Math.ceil(labels.length / 8);
    return (
        <>
            {ticks.map((t) => {
                const y = PAD.top + plotH - plotH * t;
                return (
                    <g key={t}>
                        <line x1={PAD.left} x2={W - PAD.right} y1={y} y2={y} style={{ stroke: GRID }} strokeWidth="1" />
                        <text x={PAD.left - 8} y={y + 4} textAnchor="end" fontSize="11" style={{ fill: MUTED }}>{fmt(Math.round(max * t))}</text>
                    </g>
                );
            })}
            {labels.map((l, i) => (i % step === 0 ? (
                <text key={l + i} x={PAD.left + (plotW / labels.length) * (i + 0.5)} y={H - 12} textAnchor="middle" fontSize="11" style={{ fill: MUTED }}>{l}</text>
            ) : null))}
        </>
    );
}

export function BarChart({ data, label = 'Bar chart' }) {
    const plotH = H - PAD.top - PAD.bottom;
    const plotW = W - PAD.left - PAD.right;
    const max = niceMax(Math.max(0, ...data.map((d) => d.value)));
    const slot = plotW / Math.max(1, data.length);
    const barW = Math.min(46, slot * 0.6);
    return (
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="rep-svg">
            <Axes max={max} labels={data.map((d) => d.label)} />
            {data.map((d, i) => {
                const h = (d.value / max) * plotH;
                const x = PAD.left + slot * i + (slot - barW) / 2;
                return (
                    <g key={d.key ?? d.label}>
                        <rect x={x} y={PAD.top + plotH - h} width={barW} height={h} rx="4" style={{ fill: MAROON }}>
                            <title>{`${d.label}: ${d.value}`}</title>
                        </rect>
                        {d.value > 0 && (
                            <text x={x + barW / 2} y={PAD.top + plotH - h - 5} textAnchor="middle" fontSize="11" fontWeight="700" style={{ fill: INK }}>{d.value}</text>
                        )}
                    </g>
                );
            })}
        </svg>
    );
}

export function LineChart({ data, label = 'Line chart', fmt = (v) => v }) {
    const plotH = H - PAD.top - PAD.bottom;
    const plotW = W - PAD.left - PAD.right;
    const max = niceMax(Math.max(0, ...data.map((d) => d.value)));
    const slot = plotW / Math.max(1, data.length);
    const pts = data.map((d, i) => ({
        ...d,
        x: PAD.left + slot * (i + 0.5),
        y: PAD.top + plotH - (d.value / max) * plotH,
    }));
    return (
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="rep-svg">
            <Axes max={max} labels={data.map((d) => d.label)} fmt={fmt} />
            {pts.length > 1 && (
                <polyline points={pts.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" style={{ stroke: MAROON }} strokeWidth="2.5" strokeLinejoin="round" />
            )}
            {pts.map((p) => (
                <circle key={p.key ?? p.label} cx={p.x} cy={p.y} r="4.5" style={{ fill: GOLD, stroke: MAROON }} strokeWidth="2">
                    <title>{`${p.label}: ${fmt(p.value)}`}</title>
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
                    <circle key={s.label} cx="90" cy="90" r={R} fill="none" stroke={s.color} strokeWidth="22"
                        strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-offset} transform="rotate(-90 90 90)">
                        <title>{`${s.label}: ${s.value}`}</title>
                    </circle>
                );
                offset += len;
                return el;
            })}
            <text x="90" y="88" textAnchor="middle" fontSize="26" fontWeight="800" style={{ fill: INK }}>{centerValue}</text>
            <text x="90" y="107" textAnchor="middle" fontSize="11" style={{ fill: MUTED }}>{centerLabel}</text>
        </svg>
    );
}

// the 80% / 20% split bar of the financial breakdown
export function SplitBar({ net, maintenance }) {
    const total = net + maintenance;
    const netPct = total > 0 ? (net / total) * 100 : 80;
    return (
        <div className="rep-split">
            <div className="rep-split__bar" role="img" aria-label="80 percent university, 20 percent maintenance">
                <span style={{ width: `${netPct}%`, background: INK }} />
                <span style={{ width: `${100 - netPct}%`, background: GOLD }} />
            </div>
            <p className="rep-split__legend">80% university · 20% maintenance</p>
        </div>
    );
}

export const STATUS_COLORS = { completed: GREEN, active: GOLD, cancelled: MAROON };