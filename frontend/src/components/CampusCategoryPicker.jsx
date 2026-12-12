import { Info, Layers, ChevronRight } from 'lucide-react';
import { CAMPUSES, CATEGORY, CAMPUS_CATEGORIES } from '../utils/campusCategories';
import '../styles/bookingHub.css';

// Campus buttons only (used by Add Event / Add Tournament)
export function CampusPicker({ campus, onCampus }) {
    return (
        <>
            <h2 className="bk-section"><Info size={20} strokeWidth={1.8} /> Select Campus</h2>
            <div className="bk-campus" role="tablist" aria-label="Campus">
                {CAMPUSES.map((c) => (
                    <button
                        key={c.value}
                        type="button"
                        role="tab"
                        aria-selected={campus === c.value}
                        className={`bk-campus__pill${campus === c.value ? ' bk-campus__pill--on' : ''}`}
                        onClick={() => onCampus(c.value)}
                    >
                        {c.label}
                    </button>
                ))}
            </div>
        </>
    );
}

// Campus buttons + category cards (same look as the booking page)
export default function CampusCategoryPicker({ campus, category, onCampus, onCategory }) {
    return (
        <>
            <CampusPicker campus={campus} onCampus={onCampus} />

            <h2 className="bk-section"><Layers size={20} strokeWidth={1.8} /> Select Category</h2>
            <div className="bk-list">
                {CAMPUS_CATEGORIES[campus].map((key) => {
                    const { title, Icon } = CATEGORY[key];
                    // GIU Berlin only has the table tennis area under sports
                    const text = campus === 'BERLIN' && key === 'sport' ? 'Table tennis area' : CATEGORY[key].text;
                    return (
                        <button
                            key={key}
                            type="button"
                            aria-pressed={category === key}
                            className={`bk-item${category === key ? ' bk-item--on' : ''}`}
                            onClick={() => onCategory(key)}
                        >
                            <span className="bk-item__icon"><Icon size={26} strokeWidth={1.6} /></span>
                            <span className="bk-item__text">
                                <strong>{title}</strong>
                                <small>{text}</small>
                            </span>
                            <ChevronRight className="bk-item__arrow" size={22} strokeWidth={1.8} />
                        </button>
                    );
                })}
            </div>
        </>
    );
}