import { useEffect } from 'react';
import { X } from 'lucide-react';
import '../styles/account.css';

export default function Modal({ open, title, onClose, children }) {
    useEffect(() => {
        if (!open) return;
        const onKey = (e) => e.key === 'Escape' && onClose();
        document.addEventListener('keydown', onKey);
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.removeEventListener('keydown', onKey);
            document.body.style.overflow = prev;
        };
    }, [open, onClose]);

    if (!open) return null;

    return (
        <div className="xmodal" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
            <div className="xmodal__box" role="dialog" aria-modal="true" aria-label={title}>
                <header className="xmodal__head">
                    <h2>{title}</h2>
                    <button type="button" className="xmodal__close" onClick={onClose} aria-label="Close">
                        <X size={18} />
                    </button>
                </header>
                {children}
            </div>
        </div>
    );
}