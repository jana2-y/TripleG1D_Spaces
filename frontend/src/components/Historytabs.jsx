const TABS = [
    { key: 'active', label: 'Active' },
    { key: 'finished', label: 'Finished' },
    { key: 'cancelled', label: 'Cancelled' },
];

export default function HistoryTabs({ value, counts, onChange }) {
    return (
        <div className="tabs" role="tablist" aria-label="Booking status">
            {TABS.map(({ key, label }) => {
                const selected = value === key;
                return (
                    <button
                        key={key}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        className={`tab ${selected ? 'tab--active' : ''}`}
                        onClick={() => onChange(key)}
                    >
                        {selected && <i className="tab__dot" />}
                        {label}
                        <span className="tab__count">{counts[key]}</span>
                    </button>
                );
            })}
        </div>
    );
}