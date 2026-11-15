import { useId } from 'react';
import { ChevronDown } from 'lucide-react';

// A labelled dropdown. `options` can be plain strings or { value, label } objects.
export default function SelectField({ label, icon: Icon, value, onChange, options, placeholder, disabled = false }) {
    const id = useId();

    return (
        <div className={`field ${disabled ? 'field--disabled' : ''}`}>
            <label className="field__label" htmlFor={id}>{label}</label>
            <div className="field__control">
                {Icon && <Icon size={18} strokeWidth={1.8} className="field__icon" />}
                <select
                    id={id}
                    className="field__select"
                    value={value}
                    disabled={disabled}
                    onChange={(e) => onChange(e.target.value)}
                >
                    <option value="" disabled>{placeholder}</option>
                    {options.map((o) => {
                        const optionValue = typeof o === 'string' ? o : o.value;
                        const optionLabel = typeof o === 'string' ? o : o.label;
                        return <option key={optionValue} value={optionValue}>{optionLabel}</option>;
                    })}
                </select>
                <ChevronDown size={16} strokeWidth={2} className="field__chevron" />
            </div>
        </div>
    );
}