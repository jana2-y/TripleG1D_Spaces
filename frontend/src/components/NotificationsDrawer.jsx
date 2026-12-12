import { useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BellOff, CheckCheck, X } from 'lucide-react';

const rel = (ts, now = Date.now()) => {
    const diff = ts - now;
    const mins = Math.round(Math.abs(diff) / 60_000);
    const text = mins < 60 ? `${Math.max(mins, 1)}m` : mins < 48 * 60 ? `${Math.round(mins / 60)}h` : `${Math.round(mins / 1440)}d`;
    return diff > 0 ? `in ${text}` : `${text} ago`;
};

export default function NotificationsDrawer({ open, items, readIds, onRead, onReadAll, onClose, role }) {
    const closeRef = useRef(null);
    const navigate = useNavigate();

    useEffect(() => {
        if (!open) return;
        closeRef.current?.focus();
        const onKey = (e) => e.key === 'Escape' && onClose();
        document.addEventListener('keydown', onKey);
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.removeEventListener('keydown', onKey);
            document.body.style.overflow = previousOverflow;
        };
    }, [open, onClose]);

    if (!open) return null;

    const isEndUser = ['STUDENT', 'STAFF', 'EXTERNAL_GUEST'].includes(String(role).toUpperCase());
    const unread = items.filter((i) => !readIds.has(i.id)).length;

    return (
        <div className="notif-backdrop" onClick={onClose}>
            <aside
                className="notif"
                role="dialog"
                aria-modal="true"
                aria-labelledby="notif-title"
                onClick={(e) => e.stopPropagation()}
            >
                <header className="notif__head">
                    <div>
                        <h2 id="notif-title" className="notif__title">Notifications</h2>
                        <p className="notif__sub">{unread > 0 ? `${unread} unread` : 'You are all caught up'}</p>
                    </div>
                    <button ref={closeRef} type="button" className="notif__x" aria-label="Close notifications" onClick={onClose}>
                        <X size={18} strokeWidth={2} />
                    </button>
                </header>

                {items.length > 0 && (
                    <button type="button" className="notif__all" onClick={onReadAll} disabled={unread === 0}>
                        <CheckCheck size={16} strokeWidth={2} /> Mark all as read
                    </button>
                )}

                {items.length === 0 ? (
                    <div className="notif__empty">
                        <BellOff size={30} strokeWidth={1.6} />
                        <p>No notifications yet.</p>
                        {isEndUser && (
                            <>
                                <small>Booking reminders, cancellations and account alerts will show up here.</small>
                                <Link to="/booking" className="btn btn--maroon" onClick={onClose}>Book a session</Link>
                            </>
                        )}
                    </div>
                ) : (
                    <ul className="notif__list">
                        {items.map((n) => {
                            const isUnread = !readIds.has(n.id);
                            return (
                                <li key={n.id}>
                                    <button
                                        type="button"
                                        className={`notif-item notif-item--${n.kind} ${isUnread ? 'is-unread' : ''}`}
                                        onClick={() => {
                                            onRead(n.id);
                                            if (n.to) { onClose(); navigate(n.to); }
                                        }}
                                    >
                                        <i className="notif-item__dot" aria-hidden="true" />
                                        <span className="notif-item__body">
                                            <strong>{n.title}</strong>
                                            <span>{n.text}</span>
                                        </span>
                                        <small className="notif-item__time">{rel(n.time)}</small>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </aside>
        </div>
    );
}