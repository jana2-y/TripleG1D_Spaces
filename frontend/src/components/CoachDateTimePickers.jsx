import { useEffect, useRef, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Clock } from 'lucide-react';

/* Custom date and time pickers that match the site (instead of the browser's own ones).
   Values use the same format as <input type="date"> and <input type="time">:
   date -> 'YYYY-MM-DD', time -> 'HH:mm'. onChange receives { target: { value } }. */

const pad = (n) => String(n).padStart(2, '0');
const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromISO = (s) => (s ? new Date(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10))) : null);
const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

/* closes on outside click / Escape, and opens upwards when there is no room below */
function usePopup() {
    const [open, setOpen] = useState(false);
    const [up, setUp] = useState(false);
    const ref = useRef(null);

    useEffect(() => {
        if (!open) return undefined;
        const outside = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
        const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
        document.addEventListener('pointerdown', outside);
        document.addEventListener('keydown', esc);
        return () => {
            document.removeEventListener('pointerdown', outside);
            document.removeEventListener('keydown', esc);
        };
    }, [open]);

    const toggle = (need = 340) => {
        if (!open && ref.current) {
            const r = ref.current.getBoundingClientRect();
            setUp(window.innerHeight - r.bottom < need && r.top > need);
        }
        setOpen((o) => !o);
    };

    return { open, setOpen, up, ref, toggle };
}

export function DatePicker({ id, value, onChange, min, placeholder = 'Select a date' }) {
    const { open, setOpen, up, ref, toggle } = usePopup();
    const [view, setView] = useState(() => new Date());

    const selected = fromISO(value);
    const today = new Date();

    const openPicker = () => {
        const base = selected || fromISO(min) || new Date();
        setView(new Date(base.getFullYear(), base.getMonth(), 1));
        toggle(360);
    };

    const y = view.getFullYear();
    const m = view.getMonth();
    const offset = (new Date(y, m, 1).getDay() + 6) % 7; // week starts on Monday
    const cells = Array.from({ length: 42 }, (_, i) => new Date(y, m, 1 - offset + i));

    const pick = (d) => {
        onChange({ target: { value: toISO(d) } });
        setOpen(false);
    };

    // no point going back to months that are completely in the past
    const prevDisabled = Boolean(min) && toISO(new Date(y, m, 0)) < min;

    return (
        <div ref={ref} className="dp">
            <button type="button" id={id} className="auth-input dp__btn" aria-haspopup="dialog" aria-expanded={open} onClick={openPicker}>
                <span className={selected ? '' : 'dp__placeholder'}>
                    {selected ? selected.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : placeholder}
                </span>
                <CalendarDays className="dp__icon" size={18} strokeWidth={1.8} aria-hidden="true" />
            </button>

            {open && (
                <div className={`dp__pop${up ? ' dp__pop--up' : ''}`} role="dialog" aria-label="Choose a date">
                    <div className="dp__head">
                        <button type="button" className="dp__nav" aria-label="Previous month" disabled={prevDisabled} onClick={() => setView(new Date(y, m - 1, 1))}>
                            <ChevronLeft size={18} />
                        </button>
                        <strong>{view.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</strong>
                        <button type="button" className="dp__nav" aria-label="Next month" onClick={() => setView(new Date(y, m + 1, 1))}>
                            <ChevronRight size={18} />
                        </button>
                    </div>

                    <div className="dp__week">{WEEKDAYS.map((d) => <span key={d}>{d}</span>)}</div>

                    <div className="dp__days">
                        {cells.map((d) => {
                            const iso = toISO(d);
                            const disabled = Boolean(min) && iso < min;
                            const cls = [
                                'dp__day',
                                d.getMonth() !== m ? 'dp__day--out' : '',
                                iso === toISO(today) ? 'dp__day--today' : '',
                                iso === value ? 'dp__day--on' : '',
                            ].join(' ').replace(/\s+/g, ' ').trim();
                            return (
                                <button key={iso} type="button" className={cls} disabled={disabled} onClick={() => pick(d)}>
                                    {d.getDate()}
                                </button>
                            );
                        })}
                    </div>

                    <div className="dp__foot">
                        <button type="button" className="dp__link" disabled={Boolean(min) && toISO(today) < min} onClick={() => pick(today)}>
                            Today
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}

const HOURS = Array.from({ length: 12 }, (_, i) => String(i + 1));   // 1 .. 12
const MINUTES = Array.from({ length: 12 }, (_, i) => pad(i * 5));   // 00, 05, 10 ... 55

// the value stays 'HH:mm' (24 hour) so the rest of the app keeps working
const to24 = (hour12, ampm) => pad((Number(hour12) % 12) + (ampm === 'PM' ? 12 : 0));

export function TimePicker({ id, value, onChange, placeholder = 'Select a time' }) {
    const { open, setOpen, up, ref, toggle } = usePopup();
    const hourRef = useRef(null);
    const minRef = useRef(null);

    const [h24, mi] = value ? value.split(':') : ['', ''];
    const hour = value ? String(Number(h24) % 12 || 12) : '';
    const ampm = value ? (Number(h24) >= 12 ? 'PM' : 'AM') : '';

    // bring the chosen hour / minute into view when the picker opens
    useEffect(() => {
        if (!open) return;
        [hourRef, minRef].forEach((r) => r.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'center' }));
    }, [open]);

    // the first click fills in sensible defaults, so the value is always complete
    const change = (next) => {
        const hh = next.hour ?? (hour || '9');
        const mm = next.minute ?? (mi || '00');
        const ap = next.ampm ?? (ampm || 'AM');
        onChange({ target: { value: `${to24(hh, ap)}:${mm}` } });
    };

    return (
        <div ref={ref} className="dp">
            <button type="button" id={id} className="auth-input dp__btn" aria-haspopup="dialog" aria-expanded={open} onClick={() => toggle(300)}>
                <span className={value ? '' : 'dp__placeholder'}>{value ? `${hour}:${mi} ${ampm}` : placeholder}</span>
                <Clock className="dp__icon" size={18} strokeWidth={1.8} aria-hidden="true" />
            </button>

            {open && (
                <div className={`dp__pop dp__pop--time${up ? ' dp__pop--up' : ''}`} role="dialog" aria-label="Choose a time">
                    <div className="dp__col" ref={hourRef} role="listbox" aria-label="Hour">
                        <span className="dp__colhead">Hour</span>
                        {HOURS.map((x) => (
                            <button key={x} type="button" role="option" aria-selected={x === hour}
                                className={`dp__opt${x === hour ? ' dp__opt--on' : ''}`}
                                onClick={() => change({ hour: x })}>
                                {x}
                            </button>
                        ))}
                    </div>

                    <div className="dp__col" ref={minRef} role="listbox" aria-label="Minute">
                        <span className="dp__colhead">Min</span>
                        {MINUTES.map((x) => (
                            <button key={x} type="button" role="option" aria-selected={x === mi}
                                className={`dp__opt${x === mi ? ' dp__opt--on' : ''}`}
                                onClick={() => change({ minute: x })}>
                                {x}
                            </button>
                        ))}
                    </div>

                    <div className="dp__col" role="listbox" aria-label="AM or PM">
                        <span className="dp__colhead">&nbsp;</span>
                        {['AM', 'PM'].map((x) => (
                            <button key={x} type="button" role="option" aria-selected={x === ampm}
                                className={`dp__opt${x === ampm ? ' dp__opt--on' : ''}`}
                                onClick={() => change({ ampm: x })}>
                                {x}
                            </button>
                        ))}
                    </div>

                    <div className="dp__foot">
                        <button type="button" className="dp__link" onClick={() => setOpen(false)}>Done</button>
                    </div>
                </div>
            )}
        </div>
    );
}