import { useId } from 'react';
import { CalendarDays, ChevronDown } from 'lucide-react';
import { formatLongDate } from '../utils/schedule';

// Looks like a dropdown, but opens the big date & time popup when pressed.
export default function DateTimeField({ value, disabled, hint, onClick }) {
    const id = useId();
    const text = value
        ? `${formatLongDate(value.date)} · ${value.start} – ${value.end}`
        : disabled ? hint : 'Select date & time';

    return (
        <div className={`field ${disabled ? 'field--disabled' : ''}`}>
            <label className="field__label" htmlFor={id}>Select Date &amp; Time</label>
            <button
                id={id}
                type="button"
                className="field__control field__button"
                disabled={disabled}
                onClick={onClick}
                aria-haspopup="dialog"
            >
                <CalendarDays size={18} strokeWidth={1.8} className="field__icon" />
                <span className={`field__text ${value ? '' : 'field__text--placeholder'}`}>{text}</span>
                <ChevronDown size={16} strokeWidth={2} className="field__chevron" />
            </button>
        </div>
    );
}