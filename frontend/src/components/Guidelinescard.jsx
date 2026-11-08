import { ShieldCheck, Check } from 'lucide-react';

const RULES = [
    'Appropriate athletic footwear required (molded cleats / non-marking shoes only; no metal studs).',
    'Check-in via digital QR code required at turnstiles 15 minutes prior for security clearance.',
    'No outside glass or food on turf / indoor courts. Pressurized stainless steel water canteens permitted.',
    'Maximum squad allowance: up to 18 active players plus 2 coaching staff per pitch reservation.',
    '100% refund available for cancellations made at least 24 hours in advance via the member portal wallet.',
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