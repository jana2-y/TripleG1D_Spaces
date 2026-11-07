import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import PageStatus from './PageStatus';
import { useAsync } from '../hooks/useAsync';
import { getBookedSlots } from '../api/availability';
import { getStoredUser } from '../api/client';
import {
    buildMonthCells, formatLongDate, getBookableMonths, getBookingWindow, getDateStatus,
    getSlotStatuses, maxDaysAhead, slotLabel, toISODate, weekdayLabels,
} from '../utils/schedule';
import '../styles/modal.css';      // shared backdrop
import '../styles/picker.css';

// Big popup: pick a day (this month or next), then one of its free time slots.
// Days with nothing left and slots that are taken are shown crossed out and can't be clicked.
export default function DateTimePickerModal({ facility, value, onSelect, onClose }) {
    const closeRef = useRef(null);

    const now = useMemo(() => new Date(), []);          // fixed while the popup is open
    const todayISO = toISODate(now);
    const months = useMemo(() => getBookableMonths(now), [now]);
    const weekdays = useMemo(() => weekdayLabels(), []);
    const lastISO = useMemo(() => getBookingWindow(maxDaysAhead(getStoredUser()?.role)).to, []);

    // what is already booked for THIS room (fetched every time the popup opens, so it is fresh)
    const fetchBooked = useCallback(() => getBookedSlots(facility.id), [facility.id]);
    const { data, loading, error, reload } = useAsync(fetchBooked, {});
    const booked = data ?? {};

    const [pickedDate, setPickedDate] = useState(value?.date ?? null);
    const [pickedStart, setPickedStart] = useState(value?.start ?? null);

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

    const statuses = pickedDate ? getSlotStatuses(pickedDate, booked[pickedDate], now) : [];
    const chosen = statuses.find((s) => s.slot.start === pickedStart && s.status === 'available');

    const pickDate = (iso) => {
        if (iso === pickedDate) return;
        setPickedDate(iso);
        setPickedStart(null);              // a new day means choosing the time again
    };

    const confirm = () => {
        if (!chosen) return;
        onSelect({ date: pickedDate, start: chosen.slot.start, end: chosen.slot.end });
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

                {loading || error ? (
                    <div className="picker__status"><PageStatus loading={loading} error={error} onRetry={reload} /></div>
                ) : (
                    <div className="picker__body">
                        <div className="picker__calendar">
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

                                                const status = getDateStatus(iso, booked[iso], now, lastISO);   // 'open' | 'full' | 'past'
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
                            <h3 className="picker__times-title">{pickedDate ? formatLongDate(pickedDate) : 'Available times'}</h3>

                            {pickedDate ? (
                                <div className="slots">
                                    {statuses.map(({ slot, status }) => (
                                        <button
                                            key={slot.start}
                                            type="button"
                                            className={`slot slot--${status} ${pickedStart === slot.start ? 'slot--selected' : ''}`}
                                            disabled={status !== 'available'}
                                            aria-pressed={pickedStart === slot.start}
                                            onClick={() => setPickedStart(slot.start)}
                                        >
                                            <span>{slotLabel(slot)}</span>
                                            {status !== 'available' && <small>{status === 'booked' ? 'Booked' : 'Passed'}</small>}
                                        </button>
                                    ))}
                                </div>
                            ) : (
                                <p className="picker__hint">Pick a day on the calendar to see its times.</p>
                            )}
                        </aside>
                    </div>
                )}

                <footer className="picker__foot">
                    <p className="picker__summary">
                        {chosen ? `${formatLongDate(pickedDate)} · ${slotLabel(chosen.slot)}` : 'Choose a day, then a time.'}
                    </p>
                    <button type="button" className="btn btn--maroon picker__confirm" disabled={!chosen} onClick={confirm}>
                        Confirm
                    </button>
                </footer>
            </div>
        </div>
    );
}