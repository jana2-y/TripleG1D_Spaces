import { useCallback, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Wallet, Bell, Gift, User } from 'lucide-react';
import { getStoredUser } from '../api/client';
import { useNotifications } from '../hooks/useNotifications';
import NotificationsDrawer from './NotificationsDrawer';
import '../styles/header.css';
import '../styles/notification.css';

// 4 icons: Wallet, Rewards and Profile are pages; the bell opens the notifications sidebar.
export default function Header({ user: propUser = null, homePath = null }) {
    const currentUser = propUser ?? getStoredUser();
    const displayName = currentUser?.fullName ?? currentUser?.name ?? null;
    const resolvedHomePath = homePath || (
        currentUser?.role === 'COACH'
            ? '/coach/home'
            : currentUser?.role === 'ADMIN'
                ? '/admin/home'
                : currentUser?.role === 'FACILITY_STAFF'
                    ? '/facility/home'
                    : '/home'
    );

    const [open, setOpen] = useState(false);
    const { items, readIds, unreadCount, markRead, markAllRead, reload } = useNotifications(currentUser);

    const openDrawer = () => { reload(); setOpen(true); };
    const closeDrawer = useCallback(() => setOpen(false), []);

    const iconClass = (primary, isActive) =>
        ['icon-btn', primary && 'icon-btn--primary', isActive && 'is-active'].filter(Boolean).join(' ');

    return (
        <>
            <header className="header">
                <div className="container header__inner">
                    <Link to={resolvedHomePath} className="header__logo">TripleG1D</Link>

                    <nav className="header__actions" aria-label="Quick links" style={{ alignItems: 'center' }}>
                        <NavLink to="/wallet" aria-label="Wallet" title="Wallet" className={({ isActive }) => iconClass(false, isActive)}>
                            <Wallet size={18} strokeWidth={1.8} />
                        </NavLink>

                        <button
                            type="button"
                            className={iconClass(false, open)}
                            aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
                            title="Notifications"
                            aria-haspopup="dialog"
                            onClick={openDrawer}
                        >
                            <Bell size={18} strokeWidth={1.8} />
                            {unreadCount > 0 && <span className="icon-btn__dot" />}
                        </button>

                        <NavLink to="/rewards" aria-label="Rewards" title="Rewards" className={({ isActive }) => iconClass(false, isActive)}>
                            <Gift size={18} strokeWidth={1.8} />
                        </NavLink>

                        <NavLink
                            to="/profile"
                            aria-label={displayName ? `Profile (${displayName})` : 'Profile'}
                            title={displayName ? `Profile (${displayName})` : 'Profile'}
                            className={({ isActive }) => iconClass(true, isActive)}
                        >
                            <User size={18} strokeWidth={1.8} />
                        </NavLink>
                    </nav>
                </div>
            </header>

            <NotificationsDrawer
                open={open}
                items={items}
                readIds={readIds}
                onRead={markRead}
                onReadAll={markAllRead}
                onClose={closeDrawer}
            />
        </>
    );
}