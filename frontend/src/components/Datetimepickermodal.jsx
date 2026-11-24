import { useEffect, useMemo, useRef, useState } from 'react';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';
import PageStatus from './PageStatus';
import {
    buildMonthCells, formatLongDate, fromISODate, getBookableMonths, getDateStatus,
    getSlotStatuses, slotLabel, toISODate, weekdayLabels,
} from '../utils/schedule';
import '../styles/modal.css';      // shared backdrop
import '../styles/picker.css';

// Big popup: pick any future day, then fetch live 5:00 PM – 11:00 PM hourly time slots for that facility & date via TripleG1D_API.getSchedules(facilityId, date).
// Slots where isAvailable === false are disabled and marked Booked/Passed.
export default function DateTimePickerModal({ facility, value, onSelect, onClose }) {
    const closeRef = useRef(null);

    const now = useMemo(() => new Date(), []);          // fixed while the popup is open
    const todayISO = toISODate(now);
    const weekdays = useMemo(() => weekdayLabels(), []);

    // Initialize visible month offset so if the user already picked a date many months ahead, that month opens first
    const [monthOffset, setMonthOffset] = useState(() => {
        if (!value?.date) return 0;
        const d = fromISODate(value.date);
        const diff = (d.getFullYear() - now.getFullYear()) * 12 + (d.getMonth() - now.getMonth());
        return Math.max(0, diff);
    });

    const months = useMemo(() => getBookableMonths(now, monthOffset, 2), [now, monthOffset]);

    const [pickedDate, setPickedDate] = useState(value?.date ?? todayISO);
    const [pickedScheduleId, setPickedScheduleId] = useState(value?.scheduleId ?? value?.id ?? null);
    const [pickedStart, setPickedStart] = useState(value?.start ?? null);
    const [schedulesByDate, setSchedulesByDate] = useState({});
    const [loadingSlots, setLoadingSlots] = useState(false);
    const [slotsError, setSlotsError] = useState(null);
    const [reloadKey, setReloadKey] = useState(0);

    useEffect(() => {
        closeRef.current?.focus();
        const onKey = (e) => e.key === 'Escape' && onClose();
        document.addEventListener('keydown', onKey);

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        return () => {
            document.removeEventListener('keydown', onKey);
            document.body.style.overflow = previousOverflow;
        };
    }, [onClose]);

    // Fetch real-time slots whenever facility or pickedDate changes
    useEffect(() => {
        if (!facility?.id || !pickedDate) return;
        let cancelled = false;

        async function loadSchedules() {
            setLoadingSlots(true);
            setSlotsError(null);
            try {
                const res = await window.TripleG1D_API.getSchedules(facility.id, pickedDate);
                const rawList = Array.isArray(res) ? res : (res?.schedules || res?.data || []);
                const mappedList = rawList.map((s) => ({
                    id: s.id,
                    scheduleId: s.id,
                    facilityId: s.facilityId ?? facility.id,
                    date: s.date ? String(s.date).slice(0, 10) : pickedDate,
                    startTime: s.startTime ?? s.start,
                    endTime: s.endTime ?? s.end,
                    start: s.startTime ?? s.start,
                    end: s.endTime ?? s.end,
                    durationHrs: s.durationHrs ?? 1.0,
                    isAvailable: Boolean(s.isAvailable),
                    blockReason: s.blockReason ?? null,
                }));
                if (!cancelled) {
                    setSchedulesByDate((prev) => ({ ...prev, [pickedDate]: mappedList }));
                }
            } catch (err) {
                if (!cancelled) setSlotsError(err);
            } finally {
                if (!cancelled) setLoadingSlots(false);
            }
        }

        loadSchedules();
        return () => { cancelled = true; };
    }, [facility?.id, pickedDate, reloadKey]);

    const currentSchedules = pickedDate ? (schedulesByDate[pickedDate] ?? []) : [];
    const statuses = useMemo(
        () => (pickedDate ? getSlotStatuses(pickedDate, currentSchedules) : []),
        [pickedDate, currentSchedules]
    );
    const chosen = statuses.find(
        (s) =>
            s.slot.isAvailable &&
            ((pickedScheduleId != null && s.slot.id === pickedScheduleId) ||
                (pickedStart != null && s.slot.start === pickedStart))
    );

    const pickDate = (iso) => {
        if (iso === pickedDate) return;
        setPickedDate(iso);
        setPickedScheduleId(null);
        setPickedStart(null);              // a new day means choosing the time again
    };

    const confirm = () => {
        if (!chosen) return;
        onSelect({
            scheduleId: chosen.slot.id,
            id: chosen.slot.id,
            date: pickedDate,
            start: chosen.slot.start,
            end: chosen.slot.end,
            startTime: chosen.slot.startTime,
            endTime: chosen.slot.endTime,
        });
        onClose();
    };

    return (
        <div className="modal-backdrop" onClick={onClose}>
            <div
                className="picker"
                role="dialog"
                aria-modal="true"
                aria-labelledby="picker-title"
                onClick={(e) => e.stopPropagation()}
            >
                <header className="picker__head">
                    <div>
                        <h2 id="picker-title" className="picker__title">Select Date &amp; Time</h2>
                        <p className="picker__sub">{facility.label} · {facility.where}</p>
                    </div>
                    <button ref={closeRef} type="button" className="picker__x" aria-label="Close" onClick={onClose}>
                        <X size={18} strokeWidth={2} />
                    </button>
                </header>

                <div className="picker__body">
                    <div className="picker__calendar">
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem', gap: '0.5rem' }}>
                            <button
                                type="button"
                                className="btn btn--sand"
                                style={{ padding: '0.35rem 0.7rem', fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                                disabled={monthOffset <= 0}
                                onClick={() => setMonthOffset((m) => Math.max(0, m - 1))}
                                aria-label="Previous month"
                            >
                                <ChevronLeft size={15} /> Previous
                            </button>
                            <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--muted)' }}>
                                {months[0]?.label} – {months[1]?.label}
                            </span>
                            <button
                                type="button"
                                className="btn btn--sand"
                                style={{ padding: '0.35rem 0.7rem', fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                                onClick={() => setMonthOffset((m) => m + 1)}
                                aria-label="Next month"
                            >
                                Next <ChevronRight size={15} />
                            </button>
                        </div>

                        <div className="picker__months">
                            {months.map(({ year, month, label }) => (
                                <section key={label} className="month" aria-label={label}>
                                    <h3 className="month__title">{label}</h3>

                                    <div className="month__weekdays" aria-hidden="true">
                                        {weekdays.map((d) => <span key={d}>{d}</span>)}
                                    </div>

                                    <div className="month__grid">
                                        {buildMonthCells(year, month).map((iso, i) => {
                                            if (!iso) return <span key={`blank-${i}`} />;

                                            const status = getDateStatus(iso, schedulesByDate[iso], now);   // 'open' | 'full' | 'past'
                                            const selected = iso === pickedDate;
                                            return (
                                                <button
                                                    key={iso}
                                                    type="button"
                                                    className={[
                                                        'day', `day--${status}`,
                                                        selected && 'day--selected',
                                                        iso === todayISO && 'day--today',
                                                    ].filter(Boolean).join(' ')}
                                                    disabled={status !== 'open'}
                                                    aria-pressed={selected}
                                                    aria-label={`${formatLongDate(iso)}${status === 'full' ? ', fully booked' : ''}`}
                                                    onClick={() => pickDate(iso)}
                                                >
                                                    {Number(iso.slice(8))}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </section>
                            ))}
                        </div>

                        <ul className="legend" aria-label="Legend">
                            <li><i className="legend__swatch" /> Available</li>
                            <li><i className="legend__swatch legend__swatch--selected" /> Selected</li>
                            <li><i className="legend__swatch legend__swatch--full" /> Fully booked</li>
                        </ul>
                    </div>

                    <aside className="picker__times" aria-live="polite">
                        <h3 className="picker__times-title">{pickedDate ? formatLongDate(pickedDate) : 'Available times (5 PM – 11 PM)'}</h3>

                        {!pickedDate ? (
                            <p className="picker__hint">Pick a day on the calendar to see its times.</p>
                        ) : loadingSlots || slotsError ? (
                            <PageStatus
                                loading={loadingSlots}
                                error={slotsError}
                                onRetry={() => setReloadKey((k) => k + 1)}
                            />
                        ) : statuses.length === 0 ? (
                            <p className="picker__hint">No scheduled slots available for this date.</p>
                        ) : (
                            <div className="slots">
                                {statuses.map(({ slot, status }) => {
                                    const isSelected =
                                        (pickedScheduleId != null && pickedScheduleId === slot.id) ||
                                        (pickedScheduleId == null && pickedStart === slot.start);
                                    return (
                                        <button
                                            key={slot.id ?? slot.start}
                                            type="button"
                                            className={`slot slot--${status} ${isSelected ? 'slot--selected' : ''}`}
                                            disabled={slot.isAvailable === false}
                                            aria-pressed={isSelected}
                                            onClick={() => {
                                                setPickedScheduleId(slot.id);
                                                setPickedStart(slot.start);
                                            }}
                                        >
                                            <span>{slotLabel(slot)}</span>
                                            {slot.isAvailable === false && (
                                                <small>{slot.blockReason || 'Booked'}</small>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </aside>
                </div>

                <footer className="picker__foot">
                    <p className="picker__summary">
                        {chosen ? `${formatLongDate(pickedDate)} · ${slotLabel(chosen.slot)}` : 'Choose a day, then a 1-hour slot (17:00 – 23:00).'}
                    </p>
                    <button type="button" className="btn btn--maroon picker__confirm" disabled={!chosen} onClick={confirm}>
                        Confirm
                    </button>
                </footer>
            </div>
        </div>
    );
}
