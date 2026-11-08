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
                <p className="modal__text">Are you sure you want to cancel this reservation?</p>

                <div className="modal__policy">
                    <p className="modal__policy-head"><Info size={18} strokeWidth={1.8} /> Refund &amp; Cancellation Policy</p>
                    <p className="modal__policy-body">
                        If payment was made via any method other than cash, your refund will be returned
                        within 48 hours directly to your TripleG1D app wallet.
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