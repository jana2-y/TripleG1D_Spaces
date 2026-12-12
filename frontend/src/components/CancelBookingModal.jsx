import { useEffect, useRef } from 'react';
import { TriangleAlert, Info } from 'lucide-react';
import '../styles/modal.css';

export default function CancelBookingModal({ booking, onClose, onConfirm }) {
    const goBackRef = useRef(null);

    useEffect(() => {
        if (!booking) return;

        goBackRef.current?.focus();                       // safest button gets focus first
        const onKey = (e) => e.key === 'Escape' && onClose();
        document.addEventListener('keydown', onKey);

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';          // stop the page scrolling behind the popup

        return () => {
            document.removeEventListener('keydown', onKey);
            document.body.style.overflow = previousOverflow;
        };
    }, [booking, onClose]);

    if (!booking) return null;

    const hoursUntilStart = booking.startsAt
        ? (new Date(booking.startsAt).getTime() - Date.now()) / (1000 * 60 * 60)
        : 24;
    const isLateCancel = hoursUntilStart <= 3;

    return (
        <div className="modal-backdrop" onClick={onClose}>
            <div
                className="modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="cancel-title"
                onClick={(e) => e.stopPropagation()}          // clicking inside must not close it
            >
                <span className="modal__icon"><TriangleAlert size={34} strokeWidth={1.8} /></span>

                <h2 id="cancel-title" className="modal__title">Cancel Reservation?</h2>
                <p className="modal__text">
                    {isLateCancel
                        ? 'This slot starts in 3 hours or less. Cancelling now will apply a 50% late-cancellation deduction.'
                        : 'Are you sure you want to cancel this reservation? You are more than 3 hours ahead of start time and will receive a 100% refund.'}
                </p>

                <div className="modal__policy">
                    <p className="modal__policy-head"><Info size={18} strokeWidth={1.8} /> Refund &amp; Cancellation Policy</p>
                    <p className="modal__policy-body">
                        • <strong>More than 3 hours before start:</strong> 100% full refund returned to your wallet/credit.<br />
                        • <strong>Within 3 hours of start:</strong> 50% late-cancellation deduction applies (50% refunded).<br />
                        • <strong>Ban rule:</strong> No ban on your 1st–4th cancellations. Every 5th cancellation triggers a temporary <strong>1-day (24-hour) booking ban</strong>.
                    </p>
                </div>

                <div className="modal__actions">
                    <button ref={goBackRef} type="button" className="modal__btn modal__btn--soft" onClick={onClose}>
                        Go Back
                    </button>
                    <button type="button" className="modal__btn modal__btn--danger" onClick={onConfirm}>
                        Cancel Booking
                    </button>
                </div>
            </div>
        </div>
    );
}