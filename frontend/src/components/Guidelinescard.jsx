import { ShieldCheck, Check } from 'lucide-react';

const RULES = [
    'All user roles can view schedules and book slots up to 30 days (1 full month) in advance.',
    'Appropriate athletic footwear required (molded cleats / non-marking shoes only; no metal studs).',
    'Check-in via digital QR code required at turnstiles 15 minutes prior for security clearance.',
    'No outside glass or food on turf / indoor courts. Pressurized stainless steel water canteens permitted.',
    '100% refund for cancellations made more than 3 hours before slot start time; cancellations within 3 hours incur a 50% deduction, and every 5 cancellations result in a 1-day booking ban.',
];

export default function GuidelinesCard() {
    return (
        <section className="card rules">
            <div className="rules__head">
                <span className="rules__icon"><ShieldCheck size={20} strokeWidth={1.8} /></span>
                <h2 className="rules__title">Location Rules &amp; Guidelines</h2>
                <span className="rules__chip">Ground Rules</span>
            </div>

            <p className="rules__intro">
                Compliance guarantees priority booking privileges and protects collegiate turf integrity.
            </p>

            <ul className="rules__list">
                {RULES.map((rule) => (
                    <li key={rule}>
                        <span className="rules__check"><Check size={14} strokeWidth={2.4} /></span>
                        {rule}
                    </li>
                ))}
            </ul>
        </section>
    );
}