import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import '../styles/account.css';

export default function Modal({ open, title, onClose, children, maxWidth }) {
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;

    useEffect(() => {
        if (!open) return;
        const onKey = (e) => {
            if (e.key === 'Escape') onCloseRef.current?.();
        };
        document.addEventListener('keydown', onKey);
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.removeEventListener('keydown', onKey);
            document.body.style.overflow = prev;
        };
    }, [open]);

    if (!open) return null;

    return (
        <div
            className="xmodal"
            onMouseDown={(e) => {
                if (e.target === e.currentTarget) onCloseRef.current?.();
            }}
        >
            <div
                className="xmodal__box"
                role="dialog"
                aria-modal="true"
                aria-label={title}
                style={maxWidth ? { width: `min(100%, ${maxWidth})` } : undefined}
                onClick={(e) => e.stopPropagation()}
            >
                <header className="xmodal__head">
                    <h2>{title}</h2>
                    <button
                        type="button"
                        className="xmodal__close"
                        onClick={(e) => {
                            e.stopPropagation();
                            onCloseRef.current?.();
                        }}
                        aria-label="Close"
                    >
                        <X size={18} />
                    </button>
                </header>
                {children}
            </div>
        </div>
    );
}
